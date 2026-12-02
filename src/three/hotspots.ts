import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import type { Car } from './car';
import type { PanelId } from '../core/store';
import { ICONS } from '../ui/icons';
import type { Toggleable } from '../ui/ui';

export type HotspotAction = { type: 'panel'; panel: PanelId } | { type: 'toggle'; what: Toggleable };

export interface HotspotDef {
  id: string;
  title: string;
  icon: 'plus' | 'power';
  action: HotspotAction;
}

interface Placement {
  pos: THREE.Vector3;
  normal: THREE.Vector3;
  bone?: string;
}

interface Live {
  def: HotspotDef;
  anchor: THREE.Object3D;
  el: HTMLButtonElement;
  localNormal: THREE.Vector3;
  occluded: boolean;
  /** consecutive checks that disagreed with `occluded` (hysteresis against edge flicker) */
  streak: number;
}

// The 7 hotspots of the reference. Positions are measured on the loaded model
// (see place()); fine-tune with ?dev=1 (click the car to log points).
export const HOTSPOTS: HotspotDef[] = [
  { id: 'paint', title: 'Paint colour', icon: 'plus', action: { type: 'panel', panel: 'paint' } },
  { id: 'seats', title: 'Interior colour', icon: 'plus', action: { type: 'panel', panel: 'interior' } },
  { id: 'wheelL', title: 'Wheels', icon: 'plus', action: { type: 'panel', panel: 'wheels' } },
  { id: 'wheelR', title: 'Wheels', icon: 'plus', action: { type: 'panel', panel: 'wheels' } },
  { id: 'lights', title: 'Headlights on / off', icon: 'power', action: { type: 'toggle', what: 'lights' } },
  { id: 'doors', title: 'Doors open / close', icon: 'power', action: { type: 'toggle', what: 'doors' } },
  { id: 'roof', title: 'Targa roof open / close', icon: 'power', action: { type: 'toggle', what: 'roof' } },
  { id: 'trunk', title: 'Trunk open / close', icon: 'power', action: { type: 'toggle', what: 'trunk' } },
  { id: 'hood', title: 'Front bonnet open / close', icon: 'power', action: { type: 'toggle', what: 'hood' } },
  { id: 'engine', title: 'Engine cover open / close', icon: 'power', action: { type: 'toggle', what: 'engine' } },
];

export class Hotspots {
  private live: Live[] = [];
  private ray = new THREE.Raycaster();
  private frame = 0;
  private visible = false;

  constructor(
    private car: Car,
    private onAction: (a: HotspotAction) => void,
  ) {
    this.ray.firstHitOnly = true;
    for (const def of HOTSPOTS) {
      const p = this.place(def.id);
      if (!p) {
        console.warn(`[hotspots] could not place "${def.id}"`);
        continue;
      }
      this.add(def, p);
    }
  }

  private place(id: string): Placement | null {
    const car = this.car;
    const lm = car.landmarks;
    const up = new THREE.Vector3(0, 1, 0);
    // the Overview camera looks at the car's -X flank
    const sideBone = (a: string, b: string) => {
      const A = car.bone(a);
      const B = car.bone(b);
      if (!A || !B) return A ? a : B ? b : undefined;
      return A.getWorldPosition(new THREE.Vector3()).x < B.getWorldPosition(new THREE.Vector3()).x ? a : b;
    };
    switch (id) {
      case 'paint': {
        const b = car.box(/^hood_a_/);
        if (!b) return null;
        const c = b.getCenter(new THREE.Vector3());
        return { pos: new THREE.Vector3(c.x, b.max.y + 0.02, c.z), normal: up, bone: 'boneHood' };
      }
      case 'seats': {
        const s = lm.steering;
        if (!s) return null;
        return { pos: new THREE.Vector3(s.x, s.y + 0.02, s.z - 0.55), normal: up };
      }
      case 'wheelL':
        return {
          pos: new THREE.Vector3(-lm.wheelX - 0.03, lm.wheelR, lm.frontAxleZ),
          normal: new THREE.Vector3(-1, 0, 0),
        };
      case 'wheelR':
        return {
          pos: new THREE.Vector3(lm.wheelX + 0.03, lm.wheelR, lm.frontAxleZ),
          normal: new THREE.Vector3(1, 0, 0),
        };
      case 'lights': {
        const bone = sideBone('boneHeadlightL', 'boneHeadlightR');
        const rx = bone === 'boneHeadlightR' ? /^headlightR_a_/ : /^headlightL_a_/;
        const b = car.box(rx);
        if (!b) return null;
        const c = b.getCenter(new THREE.Vector3());
        return {
          pos: new THREE.Vector3(c.x, b.max.y + 0.03, b.max.z - 0.05),
          normal: new THREE.Vector3(0, 0.6, 0.8),
          bone,
        };
      }
      case 'doors': {
        const b = car.box(/^doorLF_a_/);
        if (!b) return null;
        const c = b.getCenter(new THREE.Vector3());
        return {
          pos: new THREE.Vector3(b.min.x - 0.03, c.y + 0.05, c.z),
          normal: new THREE.Vector3(-1, 0, 0),
          bone: sideBone('boneDoorLF', 'boneDoorRF'),
        };
      }
      case 'roof': {
        const b = car.box(/^roof_a_/);
        if (!b) return null;
        const c = b.getCenter(new THREE.Vector3());
        return { pos: new THREE.Vector3(c.x, b.max.y + 0.03, c.z), normal: up, bone: 'boneRoof' };
      }
      // follow whichever bone each clip actually swings (not the gas struts)
      case 'trunk':
        // middle of the rear lid, ~0.5 m in from the tail
        return { pos: this.drop(0, -lm.size.z / 2 + 0.5), normal: up, bone: this.clipBone('trunk_open') };
      case 'hood':
        // front edge of the bonnet, on the side the Overview camera sees
        return { pos: this.drop(-0.3, lm.frontAxleZ + 0.35), normal: up, bone: this.clipBone('hood_open') };
      case 'engine': {
        // engine cover: between the back of the roof and the rear lid
        const roof = car.box(/^roof_a_/);
        const z = ((roof ? roof.min.z : -0.5) + (-lm.size.z / 2 + 0.5)) / 2;
        return { pos: this.drop(0, z), normal: up, bone: this.clipBone('storage_open') };
      }
    }
    return null;
  }

  /** Point on the car's top surface at (x, z), found by a ray straight down. */
  private drop(x: number, z: number): THREE.Vector3 {
    const pos = new THREE.Vector3(x, this.car.landmarks.size.y, z);
    const occ = this.car.occluder;
    if (occ) {
      this.ray.set(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0));
      this.ray.far = 10;
      const hit = this.ray.intersectObject(occ, false)[0];
      if (hit) pos.copy(hit.point);
    }
    return pos.add(new THREE.Vector3(0, 0.02, 0));
  }

  private clipBone(clip: string): string | undefined {
    return this.car.animatedBones(clip).find((n) => !/strut/i.test(n));
  }

  private add(def: HotspotDef, p: Placement) {
    const el = document.createElement('button');
    el.className = 'hotspot hidden';
    el.type = 'button';
    el.setAttribute('aria-label', def.title);
    el.title = def.title;
    el.innerHTML = ICONS[def.icon];
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onAction(def.action);
    });

    const obj = new CSS2DObject(el);
    const anchor = new THREE.Object3D();
    anchor.position.copy(p.pos).addScaledVector(p.normal, 0.01);
    anchor.add(obj);
    this.car.root.add(anchor);
    const bone = p.bone ? this.car.bone(p.bone) : null;
    if (bone) bone.attach(anchor); // follows the door / lamp / roof animation

    const q = anchor.getWorldQuaternion(new THREE.Quaternion()).invert();
    const localNormal = p.normal.clone().normalize().applyQuaternion(q);
    this.live.push({ def, anchor, el, localNormal, occluded: false, streak: 0 });
  }

  setVisible(v: boolean): void {
    this.visible = v;
    for (const h of this.live) h.el.classList.toggle('hidden', !v || h.occluded);
  }

  /** Occlusion: hide hotspots behind the car or facing away from the camera. */
  update(camera: THREE.Camera): void {
    if (!this.visible || this.frame++ % 3) return;
    const occ = this.car.occluder;
    const camPos = camera.getWorldPosition(new THREE.Vector3());
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const q = new THREE.Quaternion();
    for (const h of this.live) {
      h.anchor.getWorldPosition(p);
      n.copy(h.localNormal).applyQuaternion(h.anchor.getWorldQuaternion(q));
      const toCam = camPos.clone().sub(p);
      const dist = toCam.length();
      toCam.divideScalar(dist);
      let hidden = n.dot(toCam) < -0.1;
      if (!hidden && occ) {
        this.ray.set(camPos, toCam.clone().negate());
        this.ray.far = dist - 0.05;
        hidden = this.ray.intersectObject(occ, false).length > 0;
      }
      // only switch after the new state holds for 4 checks (~12 frames)
      if (hidden === h.occluded) {
        h.streak = 0;
      } else if (++h.streak >= 4) {
        h.streak = 0;
        h.occluded = hidden;
        h.el.classList.toggle('hidden', hidden);
      }
    }
  }

  /** Dev helper: positions of all hotspots in world space. */
  dump() {
    return this.live.map((h) => ({ id: h.def.id, world: h.anchor.getWorldPosition(new THREE.Vector3()).toArray() }));
  }
}
