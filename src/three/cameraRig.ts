import * as THREE from 'three';
import type { Stage } from './stage';
import { spotDir, type Spot } from '../config/presets';
import { tween, cancelGroup, Ease, type EaseFn } from '../core/tween';

const TAU = Math.PI * 2;

/** Moves the camera between spots by tweening target / yaw / pitch / distance (never cuts through the car). */
export class CameraRig {
  private dir = new THREE.Vector3();
  /** Whether user orbit input is allowed when no tween is running. */
  inputEnabled = false;
  busy = false;

  constructor(private stage: Stage) {}

  current(): Spot {
    const { camera, controls } = this.stage;
    const off = camera.position.clone().sub(controls.target);
    const dist = off.length();
    return {
      target: controls.target.clone(),
      yaw: Math.atan2(off.x, off.z),
      pitch: -Math.asin(THREE.MathUtils.clamp(off.y / dist, -1, 1)),
      dist,
    };
  }

  apply(target: THREE.Vector3, yaw: number, pitch: number, dist: number): void {
    const { camera, controls } = this.stage;
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(spotDir(yaw, pitch, this.dir), dist);
    camera.lookAt(target);
  }

  jump(s: Spot): void {
    cancelGroup('camera');
    this.apply(s.target, s.yaw, s.pitch, s.dist);
    this.settle();
  }

  async flyTo(s: Spot, ms = 1000, ease: EaseFn = Ease.cubicInOut): Promise<void> {
    cancelGroup('camera');
    const from = this.current();
    let dy = (s.yaw - from.yaw) % TAU;
    if (dy > Math.PI) dy -= TAU;
    if (dy < -Math.PI) dy += TAU;
    const t = new THREE.Vector3();
    this.busy = true;
    this.stage.controls.enabled = false;
    this.stage.controlsActive = false;
    let finished = false;
    await tween(
      ms,
      (e) => {
        t.lerpVectors(from.target, s.target, e);
        this.apply(t, from.yaw + dy * e, from.pitch + (s.pitch - from.pitch) * e, from.dist + (s.dist - from.dist) * e);
        if (e >= 1) finished = true;
      },
      ease,
      'camera',
    );
    // a cancelled tween resolves early; only the last fly-to restores input
    if (finished) this.settle();
  }

  private settle(): void {
    this.busy = false;
    const c = this.stage.controls;
    c.enabled = this.inputEnabled;
    this.stage.controlsActive = true;
    c.update();
  }

  setInput(enabled: boolean): void {
    this.inputEnabled = enabled;
    if (!this.busy) this.stage.controls.enabled = enabled;
  }
}
