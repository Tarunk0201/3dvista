import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { SCENE } from '../config/scene';
import { tickTweens } from '../core/tween';

const D = THREE.MathUtils.DEG2RAD;

/** Live light state in reference units; applied to the three.js lights every frame. */
export interface LightState {
  yaw: number;
  pitch: number;
  intensity: number;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly css2d = new CSS2DRenderer();
  readonly lights: THREE.DirectionalLight[] = [];
  readonly lightState: LightState[];
  readonly env = { intensity: 0 };
  /** Where lights aim and the shadow camera centres (set once the model is loaded). */
  readonly focus = new THREE.Vector3(0, 0.5, 0);

  private floor: THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial>;
  private contact: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private frameHooks: ((dt: number) => void)[] = [];
  private lastT = performance.now();
  /** When false the render loop skips OrbitControls.update (camera tweens own the camera). */
  controlsActive = true;

  constructor(private host: HTMLElement) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = SCENE.exposure;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.xr.enabled = true;
    host.appendChild(r.domElement);
    this.renderer = r;

    this.css2d.domElement.className = 'css2d-layer';
    host.appendChild(this.css2d.domElement);

    this.camera = new THREE.PerspectiveCamera(SCENE.fov, 1, SCENE.near, SCENE.far);
    this.camera.position.set(-3, 1.6, 4);

    const c = new OrbitControls(this.camera, r.domElement);
    c.enablePan = false;
    c.enableDamping = true;
    c.dampingFactor = SCENE.damping;
    c.rotateSpeed = SCENE.rotateSpeed;
    c.zoomSpeed = SCENE.zoomSpeed;
    c.minPolarAngle = 0;
    c.maxPolarAngle = Math.PI / 2 - 0.01; // never below the horizon
    c.maxDistance = SCENE.maxDistance;
    c.enabled = false; // enabled when the intro finishes
    this.controls = c;

    // grab / grabbing cursor
    r.domElement.addEventListener('pointerdown', () => r.domElement.classList.add('grabbing'));
    window.addEventListener('pointerup', () => r.domElement.classList.remove('grabbing'));

    // environment (soft studio reflections, not visible as a background)
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // lights — all start at 0 and are ramped up by the intro
    this.lightState = SCENE.lights.map((l) => ({ yaw: l.yaw, pitch: l.pitch, intensity: 0 }));
    for (const cfg of SCENE.lights) {
      const l = new THREE.DirectionalLight(0xffffff, 0);
      l.castShadow = cfg.shadow;
      if (cfg.shadow) {
        l.shadow.mapSize.set(2048, 2048);
        l.shadow.bias = -0.0005;
        l.shadow.normalBias = 0.02;
        l.shadow.radius = 4;
        const cam = l.shadow.camera;
        cam.left = cam.bottom = -3.5;
        cam.right = cam.top = 3.5;
        cam.near = 1;
        cam.far = 30;
      }
      this.scene.add(l, l.target);
      this.lights.push(l);
    }

    // invisible floor that only receives the shadow
    this.floor = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.ShadowMaterial({ opacity: SCENE.shadowOpacity }),
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    // soft contact shadow under the body (darkest right under the car)
    this.contact = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: contactTexture(),
        transparent: true,
        depthWrite: false,
        opacity: SCENE.contactShadowOpacity,
        color: 0x000000,
      }),
    );
    this.contact.rotation.x = -Math.PI / 2;
    this.contact.position.y = 0.002;
    this.contact.renderOrder = -1;
    this.scene.add(this.contact);

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  /** Size the contact shadow to the car's footprint. */
  setFootprint(width: number, length: number): void {
    this.contact.scale.set(width * 1.25, length * 1.12, 1);
  }

  setShadowOpacity(floor: number, contact: number): void {
    this.floor.material.opacity = floor;
    this.contact.material.opacity = contact;
  }

  onFrame(f: (dt: number) => void): void {
    this.frameHooks.push(f);
  }

  resize(): void {
    const w = this.host.clientWidth || window.innerWidth;
    const h = this.host.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? SCENE.fovPortrait : SCENE.fov;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.css2d.setSize(w, h);
  }

  applyLights(): void {
    const scale = SCENE.lightScale;
    this.lightState.forEach((s, i) => {
      const l = this.lights[i];
      // reference yaw convention is mirrored relative to this model (see presets.ts)
      const yaw = -s.yaw * D;
      const p = s.pitch * D;
      const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p));
      l.position.copy(this.focus).addScaledVector(dir, 12);
      l.target.position.copy(this.focus);
      l.intensity = Math.max(0, s.intensity) * scale;
    });
    this.scene.environmentIntensity = this.env.intensity;
  }

  start(): void {
    this.renderer.setAnimationLoop(() => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - this.lastT) / 1000);
      this.lastT = now;
      tickTweens(now);
      for (const f of this.frameHooks) f(dt);
      if (this.controlsActive) this.controls.update(dt);
      this.applyLights();
      this.renderer.render(this.scene, this.camera);
      if (!this.renderer.xr.isPresenting) this.css2d.render(this.scene, this.camera);
    });
  }
}

function contactTexture(): THREE.CanvasTexture {
  const s = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d')!;
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.75, 'rgba(255,255,255,0.25)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
