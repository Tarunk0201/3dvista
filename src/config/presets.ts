// Camera presets ("spots"). Values marked `mg(...)` are the reference tour's numbers
// (MG Roadster units, floor at y = -0.59) converted to this model by the factor k.
// Presets that depend on where things are on *this* car are built from landmarks
// measured on the loaded GLB. Re-author any preset with the dev tool (?dev=1, key P).

import * as THREE from 'three';

export interface Spot {
  target: THREE.Vector3;
  yaw: number; // radians, world azimuth: camera dir = (sin yaw, ., cos yaw)
  pitch: number; // radians, negative = camera above target
  dist: number;
}

export interface Landmarks {
  size: THREE.Vector3;
  k: number; // this car's length / reference car's length
  steering: THREE.Vector3 | null;
  mirrorC: THREE.Vector3 | null;
  wheelX: number; // |x| of the wheel outer face
  wheelR: number; // wheel radius
  frontAxleZ: number;
  rearAxleZ: number;
}

export type PresetId =
  | 'overview'
  | 'overviewMobile'
  | 'specs'
  | 'interior'
  | 'wheels'
  | 'lights'
  | 'trunk'
  | 'paint'
  | 'interiorColour'
  | 'doorsOpen'
  | 'roofOpen'
  | 'hoodOpen'
  | 'engineBay';

const MG_FLOOR = -0.59;
export const MG_LENGTH = 3.89;
// The reference's yaw runs the other way round relative to this model's axes.
// Mirroring X keeps the Overview framing (front 3/4, nose to screen-right).
const MIRROR = -1;
const D = THREE.MathUtils.DEG2RAD;

export function mg(k: number, x: number, y: number, z: number, yaw: number, pitch: number, dist: number): Spot {
  return {
    target: new THREE.Vector3(MIRROR * x * k, (y - MG_FLOOR) * k, z * k),
    yaw: MIRROR * yaw * D,
    pitch: pitch * D,
    dist: dist * k,
  };
}

/** A spot whose target is in this model's world space but whose angles use the reference convention. */
function at(target: THREE.Vector3, yaw: number, pitch: number, dist: number): Spot {
  return { target: target.clone(), yaw: MIRROR * yaw * D, pitch: pitch * D, dist };
}

/** Inverse of `mg()` — used by the dev tool to print presets in reference units. */
export function toMg(s: Spot, k: number) {
  const r = (v: number, n = 4) => +v.toFixed(n);
  return {
    x: r((MIRROR * s.target.x) / k),
    y: r(s.target.y / k + MG_FLOOR),
    z: r(s.target.z / k),
    yaw: r((MIRROR * s.yaw) / D, 2),
    pitch: r(s.pitch / D, 2),
    dist: r(s.dist / k, 4),
  };
}

export function spotDir(yaw: number, pitch: number, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
}

export function buildPresets(lm: Landmarks): Record<PresetId, Spot> {
  const k = lm.k;
  const h = lm.size.y;
  const steering = lm.steering ?? new THREE.Vector3(0.3, h * 0.65, 0.3);
  const cabin = new THREE.Vector3(0, h * 0.55, steering.z - 0.35);
  return {
    overview: mg(k, 0.23912, -0.24331, 0.22663, 29.55, -15.63, 4.11),
    // reference values, pulled back 25% for the longer car + portrait framing
    overviewMobile: mg(k, 0.19, -0.9, 0.44, 30.97, -20.84, 4.05 * 1.25),
    specs: mg(k, 0.17766, -0.23285, 0.24047, -15.31, -7.94, 3.6168),
    // driver's view: behind the steering wheel, looking forward over the dash
    interior: at(steering.clone().add(new THREE.Vector3(0, 0.02, 0.32)), 188, -14, 1.0),
    wheels: at(new THREE.Vector3(lm.wheelX * 0.85, lm.wheelR, lm.frontAxleZ), -48, -6, 2.05),
    lights: mg(k, -0.03644, -0.24458, 0.4735, -0.8, -6.63, 3.08561),
    trunk: mg(k, -0.43738, -0.64656, 0.13786, -157.47, -21.26, 4.33506),
    paint: mg(k, 0.04477, -0.34386, 0.45599, -42.51, -20.53, 4.11),
    interiorColour: at(cabin, -270.37, -89.99, 4.85 * k),
    doorsOpen: mg(k, -0.03161, -0.37997, -0.27068, 217.48, -23.99, 4.05082),
    // the Jalpa has no window animation: this button drives the targa roof instead
    roofOpen: at(new THREE.Vector3(0, h * 0.6, -0.1), 212, -30, 4.7),
    // front 3/4, high, looking into the front compartment
    hoodOpen: at(new THREE.Vector3(0, h * 0.55, lm.frontAxleZ), 35, -30, 3.9),
    // behind and above the cabin, looking down into the engine bay
    engineBay: at(new THREE.Vector3(0, h * 0.7, lm.rearAxleZ + 0.45), 155, -42, 3.4),
  };
}

/** Cinematic intro shots (reference §7.2). */
export function buildIntroSpots(lm: Landmarks) {
  const k = lm.k;
  const mirror = lm.mirrorC;
  return {
    grilleA: mg(k, 0.58, -0.07, 1.07, 51.74, 0, 1.72),
    grilleB: mg(k, 0.47, -0.1, 1.11, 44.09, 0, 1.42),
    wheelA: mg(k, 0.17, -0.36, 0.36, -317.58, -2.99, 1.84),
    wheelB: mg(k, 0.17, -0.36, 0.36, -317.58, -2.99, 2.03),
    mirrorA: mirror ? at(mirror, -401.42, -6.89, 1.38 * k) : mg(k, -0.01, 0.12, -0.34, -401.42, -6.89, 1.38),
    mirrorB: mirror
      ? at(mirror.clone().add(new THREE.Vector3(0, 0.14 * k, 0)), -401.42, -6.89, 1.38 * k)
      : mg(k, -0.02, 0.26, -0.35, -401.42, -6.89, 1.38),
    frontA: mg(k, -0.03, -0.07, 0.47, -0.87, -2.45, 2.56),
    frontB: mg(k, -0.03, -0.07, 0.47, -0.87, -2.45, 4.21),
  };
}
