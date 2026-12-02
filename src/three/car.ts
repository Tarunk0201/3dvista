import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import type { Landmarks } from '../config/presets';
import { MG_LENGTH } from '../config/presets';
import type { Variant } from '../config/content';
import { tween, cancelGroup, Ease } from '../core/tween';

// GLTFLoader strips "[", "]" and "." from node names, so
// "headlightL_a_3_[emitter_ch1]" arrives as "headlightL_a_3_emitter_ch1".
const RX = {
  paint: /_carpaint\d*(_\d+)?$/,
  interior: /_(blk)?leather|_suede/,
  // the visible rim face is the (misnamed) "chrome" part; colours come from vertex colours
  rims: /^rim_.*(chrome|aluminum_machined_satin)/,
  headL: /^headlightL_a_\d+_emitter_ch1/,
  headR: /^headlightR_a_\d+_emitter_ch1/,
  tail: /^taillight(L|R|CHMSL)_a_\d+_emitter_ch1/,
  // red lens glass in front of the tail-lamp reflectors (lit too, or the lamps look off)
  tailGlass: /^taillight(L|R|CHMSL)Bulbs_a_/,
  // lens meshes used to position the glow sprites
  headLensL: /^headlightLBulbs_a_/,
  headLensR: /^headlightRBulbs_a_/,
  tailLensL: /^taillightLBulbs_a_1/, // the red (inner) bulb of each cluster
  tailLensR: /^taillightRBulbs_a_1/,
  // big dotted lens cover over each tail cluster — it hides the bulbs, so it must glow too
  tailCover: /^glass(L|R)TL/,
  wheels: /^(rim_|tyre_)/,
  steering: /^steeringWheel_/,
  mirrorC: /mirror_center/,
  hood: /^hood_a_/,
  roof: /^roof_a_/,
  doors: /^doorLF_a_/,
};

type AnimGroup = 'doors' | 'roof' | 'lights' | 'trunk' | 'hood' | 'engine';
// Clip names in this GLB don't match the parts: "hood" = front bonnet,
// "storage" = engine cover behind the cabin, "trunk" = rear luggage lid.
const GROUP_CLIPS: Record<AnimGroup, string[]> = {
  doors: ['doorLF', 'doorRF'],
  roof: ['roof'],
  lights: ['headlightL', 'headlightR'],
  trunk: ['trunk'],
  hood: ['hood'],
  engine: ['storage'],
};

interface Tintable {
  mat: THREE.MeshStandardMaterial;
  map: THREE.Texture | null; // original base-colour texture
  vertexColors: boolean;
  base: THREE.Color; // original colour
  norm: THREE.Color; // 1 / average linear colour of the base map (so tint â‰ˆ final colour)
  metalness: number;
  roughness: number;
}

export class Car {
  readonly root = new THREE.Group();
  model!: THREE.Object3D;
  landmarks!: Landmarks;
  mixer!: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private tint: Record<'paint' | 'interior' | 'rims', Tintable[]> = { paint: [], interior: [], rims: [] };
  private lamps: { mat: THREE.MeshStandardMaterial; color: THREE.Color; max: number }[] = [];
  private glows: { sprite: THREE.Sprite; max: number; meshes: THREE.Mesh[]; dir: 1 | -1 }[] = [];
  private lampLevel = 0;
  private night = 0;
  occluder: THREE.Mesh | null = null;
  private bakeTimer = 0;

  async load(url: string, onProgress: (p: number) => void): Promise<void> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url, (e) => {
      if (e.total) onProgress(e.loaded / e.total);
    });
    this.model = gltf.scene;
    this.root.add(this.model);

    this.model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.frustumCulled = false; // skinned parts move outside their rest bounds
      const mat = m.material as THREE.MeshStandardMaterial;
      m.castShadow = !mat.transparent;
      m.receiveShadow = false;
    });

    this.updateSkeletons();
    this.rebase();
    this.measureLandmarks();
    this.setupMaterials();
    this.setupAnimations(gltf.animations);
    this.setupGlows();
    this.bakeOccluder();
  }

  // ------------------------------------------------------------------ geometry
  private updateSkeletons(bounds = true) {
    this.root.updateMatrixWorld(true);
    this.model.traverse((o) => {
      const s = o as THREE.SkinnedMesh;
      if (s.isSkinnedMesh) {
        s.skeleton.update();
        if (bounds) {
          s.computeBoundingBox(); // skinned bounds in the current pose
          s.computeBoundingSphere();
        }
      }
    });
  }

  /** Centre in X/Z and put the lowest point (tyres) on y = 0. */
  private rebase() {
    const box = new THREE.Box3().setFromObject(this.model);
    const c = box.getCenter(new THREE.Vector3());
    this.model.position.set(-c.x, -box.min.y, -c.z);
    this.updateSkeletons();
  }

  meshes(rx: RegExp): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    this.model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && rx.test(o.name)) out.push(o as THREE.Mesh);
    });
    return out;
  }

  box(rx: RegExp | THREE.Mesh[]): THREE.Box3 | null {
    const list = Array.isArray(rx) ? rx : this.meshes(rx);
    if (!list.length) return null;
    const b = new THREE.Box3();
    for (const m of list) b.expandByObject(m);
    return b;
  }

  bone(name: string): THREE.Object3D | null {
    return this.model.getObjectByName(name) ?? null;
  }

  private measureLandmarks() {
    const size = new THREE.Box3().setFromObject(this.model).getSize(new THREE.Vector3());
    const wheels = this.box(RX.wheels);
    let wheelX = size.x / 2 - 0.1;
    let wheelR = 0.32;
    let frontAxleZ = size.z * 0.3;
    let rearAxleZ = -size.z * 0.3;
    if (wheels) {
      const ws = wheels.getSize(new THREE.Vector3());
      const wc = wheels.getCenter(new THREE.Vector3());
      wheelR = ws.y / 2;
      wheelX = ws.x > 1 ? Math.max(-wheels.min.x, wheels.max.x) : Math.abs(wc.x) + ws.x / 2;
      if (ws.z > 1.5) {
        frontAxleZ = wheels.max.z - wheelR;
        rearAxleZ = wheels.min.z + wheelR;
      } else {
        frontAxleZ = wc.z;
        rearAxleZ = -wc.z;
      }
    }
    this.landmarks = {
      size,
      k: size.z / MG_LENGTH,
      steering: this.box(RX.steering)?.getCenter(new THREE.Vector3()) ?? null,
      mirrorC: this.box(RX.mirrorC)?.getCenter(new THREE.Vector3()) ?? null,
      wheelX,
      wheelR,
      frontAxleZ,
      rearAxleZ,
    };
    console.info(
      `[car] size ${size.x.toFixed(2)} Ã— ${size.y.toFixed(2)} Ã— ${size.z.toFixed(2)} m, k = ${this.landmarks.k.toFixed(3)}`,
      this.landmarks,
    );
  }

  // ----------------------------------------------------------------- materials
  private setupMaterials() {
    const clones = new Map<string, Map<THREE.Material, THREE.MeshStandardMaterial>>();
    const collect = (key: 'paint' | 'interior' | 'rims', rx: RegExp) => {
      const map = new Map<THREE.Material, THREE.MeshStandardMaterial>();
      clones.set(key, map);
      for (const m of this.meshes(rx)) {
        const src = m.material as THREE.MeshStandardMaterial;
        let c = map.get(src);
        if (!c) {
          c = src.clone();
          map.set(src, c);
          this.tint[key].push({
            mat: c,
            map: c.map,
            vertexColors: c.vertexColors,
            base: c.color.clone(),
            norm: inverseAverage(c.map),
            metalness: c.metalness,
            roughness: c.roughness,
          });
        }
        m.material = c;
      }
    };
    collect('paint', RX.paint);
    collect('interior', RX.interior);
    collect('rims', RX.rims);

    // useMap: glow through the lens's own texture (keeps the dotted lens pattern)
    const lamp = (rx: RegExp, hex: number, max: number, useMap = false) => {
      for (const m of this.meshes(rx)) {
        const c = (m.material as THREE.MeshStandardMaterial).clone();
        c.emissive = new THREE.Color(hex);
        c.emissiveIntensity = 0;
        c.emissiveMap = useMap ? c.map : null;
        m.material = c;
        this.lamps.push({ mat: c, color: new THREE.Color(hex), max });
      }
    };
    lamp(RX.headL, 0xfff4e0, 3);
    lamp(RX.headR, 0xfff4e0, 3);
    lamp(RX.tail, 0xff1a00, 2);
    lamp(RX.tailGlass, 0xff1a00, 1.6);
    lamp(RX.tailCover, 0xff2a10, 1.4, true);
    console.info(
      `[car] paint mats ${this.tint.paint.length}, interior ${this.tint.interior.length}, rims ${this.tint.rims.length}, lamps ${this.lamps.length}`,
    );
  }

  applyVariant(group: 'paint' | 'interior' | 'rims', v: Variant): void {
    for (const t of this.tint[group]) {
      // paint & rims: this model stores their colour in vertex colours (COLOR_0), so a new
      // colour switches them (and any base map) off; the original turns them back on
      const replace = v.color !== null && group !== 'interior';
      const map = replace ? null : t.map;
      const vc = replace ? false : t.vertexColors;
      if (t.mat.map !== map || t.mat.vertexColors !== vc) {
        t.mat.map = map;
        t.mat.vertexColors = vc;
        t.mat.needsUpdate = true;
      }
      if (v.color === null) {
        t.mat.color.copy(t.base);
        t.mat.metalness = t.metalness;
        t.mat.roughness = t.roughness;
      } else if (!map) {
        t.mat.color.set(v.color);
        t.mat.metalness = v.metalness ?? t.metalness;
        t.mat.roughness = v.roughness ?? t.roughness;
      } else {
        t.mat.color.set(v.color).multiply(t.norm);
        t.mat.metalness = v.metalness ?? t.metalness;
        t.mat.roughness = v.roughness ?? t.roughness;
      }
    }
  }

  // ---------------------------------------------------------------- animations
  private setupAnimations(clips: THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const clip of clips) {
      // Every clip keys all ~300 bones; strip the constant ones so clips layer.
      clip.tracks = clip.tracks.filter((t) => !isConstantTrack(t));
      const a = this.mixer.clipAction(clip);
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
      this.actions.set(clip.name, a);
    }
    this.mixer.addEventListener('finished', () => this.scheduleBake());
  }

  hasClip(name: string): boolean {
    return this.actions.has(name);
  }

  /** Bones a clip actually moves (after constant tracks were stripped). */
  animatedBones(clip: string): string[] {
    const a = this.actions.get(clip);
    if (!a) return [];
    return [...new Set(a.getClip().tracks.map((t) => t.name.split('.')[0]))];
  }

  /** Play the open or close clips of a group; resolves when they finish. */
  animate(group: AnimGroup, open: boolean): Promise<void> {
    let dur = 0;
    for (const base of GROUP_CLIPS[group]) {
      const on = this.actions.get(`${base}_${open ? 'open' : 'close'}`);
      const off = this.actions.get(`${base}_${open ? 'close' : 'open'}`);
      if (!on) continue;
      off?.stop();
      on.reset().play();
      dur = Math.max(dur, on.getClip().duration);
    }
    return new Promise((r) => setTimeout(r, dur * 1000));
  }

  playOnce(name: string): void {
    const a = this.actions.get(name);
    a?.reset().play();
  }

  update(dt: number): void {
    this.mixer?.update(dt);
    if (this.lampLevel > 0) this.placeGlows();
  }

  // ---------------------------------------------------------------------- lamps
  /**
   * One glow sprite per lamp, placed on the front face of that lamp's lens.
   * The lens is re-measured in its current (skinned) pose while the glow is visible,
   * so the glow follows the pop-up headlamps as they rise.
   */
  private setupGlows() {
    const tex = glowTexture();
    const add = (rx: RegExp, color: number, size: number, dir: 1 | -1, max: number) => {
      const meshes = this.meshes(rx);
      if (!meshes.length) return;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }),
      );
      sprite.scale.setScalar(size);
      this.root.add(sprite);
      this.glows.push({ sprite, max, meshes, dir });
    };
    add(RX.headLensL, 0xfff1d6, 0.6, 1, 1);
    add(RX.headLensR, 0xfff1d6, 0.6, 1, 1);
    add(RX.tailLensL, 0xff2200, 0.42, -1, 0.85);
    add(RX.tailLensR, 0xff2200, 0.42, -1, 0.85);
    this.placeGlows();
  }

  private glowBox = new THREE.Box3();
  private meshBox = new THREE.Box3();
  private placeGlows() {
    for (const g of this.glows) {
      const b = this.glowBox.makeEmpty();
      for (const m of g.meshes) {
        const s = m as THREE.SkinnedMesh;
        if (s.isSkinnedMesh) s.computeBoundingBox(); // current pose
        else m.geometry.computeBoundingBox();
        const bb = s.isSkinnedMesh ? s.boundingBox! : m.geometry.boundingBox!;
        b.union(this.meshBox.copy(bb).applyMatrix4(m.matrixWorld));
      }
      if (b.isEmpty()) continue;
      b.getCenter(g.sprite.position);
      g.sprite.position.z = g.dir > 0 ? b.max.z + 0.02 : b.min.z - 0.02;
    }
  }

  /** 0 = off, 1 = on. */
  setLampLevel(v: number): void {
    this.lampLevel = v;
    for (const l of this.lamps) l.mat.emissiveIntensity = l.max * v;
    this.updateGlows();
  }

  setNight(v: number): void {
    this.night = v;
    this.updateGlows();
  }

  private updateGlows() {
    const o = this.lampLevel * (0.25 + 0.75 * this.night);
    for (const g of this.glows) (g.sprite.material as THREE.SpriteMaterial).opacity = o * g.max;
  }

  /** Pop-up lamps rise, then glow; reverse for off. */
  async setLights(on: boolean): Promise<void> {
    cancelGroup('lamps');
    if (on) {
      const up = this.animate('lights', true);
      await new Promise((r) => setTimeout(r, 650));
      const from = this.lampLevel;
      await tween(250, (e) => this.setLampLevel(from + (1 - from) * e), Ease.linear, 'lamps');
      await up;
    } else {
      const from = this.lampLevel;
      await tween(200, (e) => this.setLampLevel(from * (1 - e)), Ease.linear, 'lamps');
      await this.animate('lights', false);
    }
  }

  // ------------------------------------------------------------------ occluder
  /** Debounced re-bake after an animation finishes (moving doors / roof). */
  scheduleBake(): void {
    clearTimeout(this.bakeTimer);
    this.bakeTimer = window.setTimeout(() => this.bakeOccluder(), 120);
  }

  /** Bake the current skinned pose of all opaque meshes into one static BVH mesh for fast raycasts. */
  bakeOccluder(): void {
    const t0 = performance.now();
    this.updateSkeletons(false);
    const positions: number[] = [];
    const indices: number[] = [];
    const v = new THREE.Vector3();
    this.model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.Material;
      if (mat.transparent || mat.alphaTest > 0) return;
      const g = m.geometry;
      const pos = g.attributes.position;
      const base = positions.length / 3;
      for (let i = 0; i < pos.count; i++) {
        m.getVertexPosition(i, v);
        v.applyMatrix4(m.matrixWorld);
        positions.push(v.x, v.y, v.z);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) indices.push(base + g.index.getX(i));
      else for (let i = 0; i < pos.count; i++) indices.push(base + i);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    (geo as any).computeBoundsTree = computeBoundsTree;
    (geo as any).computeBoundsTree();
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    mesh.raycast = acceleratedRaycast;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrixWorld(true);
    if (this.occluder) this.occluder.geometry.dispose();
    this.occluder = mesh;
    console.info(`[car] occluder ${indices.length / 3} tris baked in ${(performance.now() - t0).toFixed(0)} ms`);
  }
}

// -------------------------------------------------------------------- helpers
function isConstantTrack(t: THREE.KeyframeTrack): boolean {
  const n = t.times.length;
  if (n < 2) return true;
  const s = t.getValueSize();
  const v = t.values;
  for (let i = 1; i < n; i++) {
    for (let j = 0; j < s; j++) if (Math.abs(v[i * s + j] - v[j]) > 1e-5) return false;
  }
  return true;
}

/** 1 / average linear colour of a texture, so `tint * norm * map` averages to `tint`. */
function inverseAverage(map: THREE.Texture | null): THREE.Color {
  const out = new THREE.Color(1, 1, 1);
  const img = map?.image as CanvasImageSource | undefined;
  if (!img) return out;
  try {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 16;
    const g = cv.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data;
    let r = 0,
      gg = 0,
      b = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i];
      gg += d[i + 1];
      b += d[i + 2];
    }
    const n = d.length / 4;
    const lin = (c: number) => Math.max(0.02, THREE.MathUtils.clamp(Math.pow(c / n / 255, 2.2), 0, 1));
    const avg = new THREE.Color(lin(r), lin(gg), lin(b));
    // per-channel inverse: removes the texture's own hue, keeps its detail; cap the boost
    out.setRGB(Math.min(8, 1 / avg.r), Math.min(8, 1 / avg.g), Math.min(8, 1 / avg.b));
  } catch {
    /* tainted or unsupported image â€” fall back to plain multiply */
  }
  return out;
}

function glowTexture(): THREE.CanvasTexture {
  const s = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d')!;
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.2, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(cv);
}
