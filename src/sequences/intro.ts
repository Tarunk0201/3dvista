// Cinematic intro (spec §7.2): grille → wheel → mirror → front, with black fades,
// an accent light sweeping the bodywork, text overlays, flashes and engine start,
// then a 4 s glide to the Overview and the UI reveal. Skippable at any time.

import type { CameraRig } from '../three/cameraRig';
import type { Car } from '../three/car';
import type { UI } from '../ui/ui';
import type { Spot } from '../config/presets';
import { wait, cancelGroup, Ease } from '../core/tween';
import { sound } from '../audio/sound';

export interface IntroDeps {
  rig: CameraRig;
  car: Car;
  ui: UI;
  shots: Record<'grilleA' | 'grilleB' | 'wheelA' | 'wheelB' | 'mirrorA' | 'mirrorB' | 'frontA' | 'frontB', Spot>;
  overview: () => Spot;
  accentTo: (p: { yaw?: number; pitch?: number; intensity?: number }, ms: number) => void;
  rampStudio: (ms: number, env: number) => void;
  /** Called exactly once, at the end or on skip. */
  finish: (skipped: boolean) => void;
}

const G = 'intro';

export class Intro {
  private cancelled = false;
  private finished = false;

  constructor(private d: IntroDeps) {}

  private get stop() {
    return this.cancelled;
  }

  /** Show a text overlay, auto-hide after 3 s. */
  private text(n: 1 | 2 | 3) {
    this.d.ui.introText(n, true);
    void wait(3000, G).then(() => this.d.ui.introText(n, false));
  }

  /** One "cut": jump to A, fade in, drift to B for 3.8 s, fade to black over the last 0.5 s. */
  private async cut(a: Spot, b: Spot, fadeIn: number, fadeOut = true): Promise<boolean> {
    const { rig, ui } = this.d;
    rig.jump(a);
    void ui.fade(0, fadeIn, G);
    await wait(100, G);
    if (this.stop) return false;
    void rig.flyTo(b, 3800, Ease.linear);
    await wait(3300, G);
    if (this.stop) return false;
    if (fadeOut) await ui.fade(1, 500, G);
    return !this.stop;
  }

  async run(): Promise<void> {
    const { ui, car, shots, accentTo, rampStudio, rig } = this.d;
    document.body.classList.add('intro-dark');
    sound.play('sting');

    // 0.0 — grille
    accentTo({ pitch: 9, intensity: 0.01, yaw: 100 }, 4000);
    ui.introChrome(true);
    if (!(await this.cut(shots.grilleA, shots.grilleB, 200))) return;

    // 3.9 — wheel
    accentTo({ pitch: 1, intensity: 0.02, yaw: 23 }, 4900);
    this.text(1);
    if (!(await this.cut(shots.wheelA, shots.wheelB, 500))) return;

    // 7.8 — mirror
    accentTo({ pitch: 90, intensity: 0.02, yaw: 180 }, 5000);
    this.text(2);
    if (!(await this.cut(shots.mirrorA, shots.mirrorB, 500))) return;

    // 11.8 — front: lamps on, flashes, engine start, studio lights ramp up
    rig.jump(shots.frontA);
    accentTo({ pitch: 66, intensity: 0.03, yaw: 150 }, 4000);
    void ui.fade(0, 1000, G);
    this.text(3);
    void wait(2000, G).then(() => {
      if (this.stop) return;
      void ui.flash();
      sound.play('light');
      void car.setLights(true);
    });
    // engine start (V8-Engine.mp3 ignition → idle); shut off when the showroom appears
    void wait(4000, G).then(() => !this.stop && sound.engineStart());
    void wait(5000, G).then(() => {
      if (!this.stop) void ui.flash();
    });
    await wait(100, G);
    if (this.stop) return;
    rampStudio(6000, 0.5);
    void wait(2500, G).then(() => ui.introChrome(false));
    accentTo({ yaw: 120 }, 4000);
    await rig.flyTo(shots.frontB, 7000, Ease.quadInOut);
    if (this.stop) return;
    await wait(100, G);
    if (this.stop) return;

    // 19.0 — glide to the Overview
    await rig.flyTo(this.d.overview(), 4000, Ease.cubicInOut);
    if (this.stop) return;
    this.end(false);
  }

  /** Jump straight to the showroom. Safe to call more than once. */
  skip(): void {
    if (this.finished) return;
    this.cancelled = true;
    cancelGroup(G);
    cancelGroup('flash');
    sound.stopAll();
    const { ui, rig } = this.d;
    ui.hideIntroAll();
    ui.setFade(1);
    rig.jump(this.d.overview());
    void ui.fade(0, 500, 'ui');
    this.end(true);
  }

  private end(skipped: boolean) {
    if (this.finished) return;
    this.finished = true;
    document.body.classList.remove('intro-dark');
    this.d.ui.hideIntroAll();
    this.d.finish(skipped);
  }
}
