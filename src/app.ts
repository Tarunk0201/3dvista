import * as THREE from 'three';
import { Stage } from './three/stage';
import { Car } from './three/car';
import { CameraRig } from './three/cameraRig';
import { Hotspots, type HotspotAction } from './three/hotspots';
import { UI, type Actions, type Toggleable } from './ui/ui';
import { Intro } from './sequences/intro';
import { store, type PanelId, type SectionId, type State } from './core/store';
import { tween, cancelGroup, Ease } from './core/tween';
import { sound } from './audio/sound';
import { SCENE } from './config/scene';
import { SECTIONS, PANELS, PAINTS, INTERIORS, WHEELS } from './config/content';
import { buildPresets, buildIntroSpots, type PresetId, type Spot } from './config/presets';

const MODEL_URL = `${import.meta.env.BASE_URL}models/jalpa.glb`;
const params = new URLSearchParams(location.search);

export class App implements Actions {
  readonly stage: Stage;
  readonly car = new Car();
  readonly rig: CameraRig;
  readonly ui: UI;
  hotspots!: Hotspots;
  presets!: Record<PresetId, Spot>;
  private intro!: Intro;
  private ready = false;
  private startRequested = false;
  private autoRoof = false;
  private xrSupported = false;

  constructor() {
    this.ui = new UI(this);
    this.stage = new Stage(document.getElementById('canvas-host')!);
    this.rig = new CameraRig(this.stage);
    store.subscribe((s, prev) => this.ui.sync(s, prev));
    this.watchSkin();
    this.ui.sync(store.get(), null);
    this.ui.setWord('OVERVIEW', false);
    document.addEventListener('fullscreenchange', () => store.set({ fullscreen: !!document.fullscreenElement }));
    void this.checkXR();
  }

  // ------------------------------------------------------------------- boot
  async boot(): Promise<void> {
    const { stage, car } = this;
    stage.start();
    try {
      await car.load(MODEL_URL, (p) => this.ui.setProgress(p));
    } catch (err) {
      console.error(err);
      document.querySelector('#loader')!.insertAdjacentHTML(
        'beforeend',
        `<p style="color:#888;font:13px sans-serif">Could not load ${MODEL_URL}. Run "npm run optimize-model" first.</p>`,
      );
      return;
    }
    stage.scene.add(car.root);
    const lm = car.landmarks;
    this.presets = buildPresets(lm);
    stage.focus.set(0, lm.size.y / 2, 0);
    stage.setFootprint(lm.size.x, lm.size.z);
    stage.controls.minDistance = SCENE.minDistanceMg * lm.k;
    stage.onFrame((dt) => {
      car.update(dt);
      this.hotspots?.update(stage.camera);
    });

    this.hotspots = new Hotspots(car, (a) => this.onHotspot(a));
    const shots = buildIntroSpots(lm);
    this.intro = new Intro({
      rig: this.rig,
      car,
      ui: this.ui,
      shots,
      overview: () => this.overviewSpot(),
      accentTo: (p, ms) => this.accentTo(p, ms),
      rampStudio: (ms, env) => this.rampLights('day', ms, [0, 1, 2, 3], env),
      finish: (skipped) => this.finishIntro(skipped),
    });

    // first frame: the opening grille shot in near darkness
    stage.env.intensity = 0.08;
    this.rig.jump(shots.grilleA);
    await stage.renderer.compileAsync(stage.scene, stage.camera);
    this.ready = true;
    this.ui.showGate();
    if (this.startRequested) this.beginIntro();

    if (params.has('dev')) void this.loadDev();
    window.addEventListener('keydown', (e) => {
      if (e.key === 'D' && e.shiftKey) void this.loadDev();
    });
    (window as any).app = this; // handy in the console
    (window as any).sound = sound;
  }

  private devLoaded = false;
  private async loadDev() {
    if (this.devLoaded || !this.ready) return;
    this.devLoaded = true;
    const { installDevTools } = await import('./dev/devtools');
    installDevTools(this);
  }

  start(): void {
    sound.setVolume(this.s.volume);
    sound.unlock();
    this.ui.hideGate();
    this.startRequested = true;
    if (this.ready) this.beginIntro();
  }

  private beginIntro() {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (params.has('skipintro') || reduced) this.intro.skip();
    else void this.intro.run();
  }

  skipIntro(): void {
    this.intro?.skip();
  }

  private finishIntro(skipped: boolean) {
    // day lights, lamps off, UI reveal
    if (skipped) sound.engineKill();
    else sound.engineStop();
    if (skipped) {
      cancelGroup('accent');
      this.rampLights('day', 0);
      void this.car.setLights(false);
    } else {
      this.rampLights('day', 1000);
      this.accentTo({ intensity: SCENE.lights[4].day }, 1000);
      sound.play('light');
      void this.car.setLights(false);
    }
    store.set({ introDone: true, lights: false });
    this.rig.setInput(true);
    this.hotspots.setVisible(true);
    this.applyDeepLink();
  }

  // ---------------------------------------------------------------- lighting
  private rampLights(mode: 'day' | 'night', ms: number, which = [0, 1, 2, 3, 4], env?: number) {
    const group = `lights-${which.join('')}`;
    cancelGroup(group);
    const st = this.stage.lightState;
    const from = which.map((i) => st[i].intensity);
    const to = which.map((i) => SCENE.lights[i][mode]);
    const envFrom = this.stage.env.intensity;
    const envTo = env ?? (mode === 'night' ? SCENE.envNight : SCENE.envDay);
    if (which.includes(4)) cancelGroup('accent');
    return tween(
      ms,
      (e) => {
        which.forEach((li, k) => (st[li].intensity = from[k] + (to[k] - from[k]) * e));
        this.stage.env.intensity = envFrom + (envTo - envFrom) * e;
      },
      Ease.linear,
      group,
    );
  }

  private accentTo(p: { yaw?: number; pitch?: number; intensity?: number }, ms: number) {
    cancelGroup('accent');
    const a = this.stage.lightState[4];
    const from = { ...a };
    void tween(
      ms,
      (e) => {
        if (p.yaw !== undefined) a.yaw = from.yaw + (p.yaw - from.yaw) * e;
        if (p.pitch !== undefined) a.pitch = from.pitch + (p.pitch - from.pitch) * e;
        if (p.intensity !== undefined) a.intensity = from.intensity + (p.intensity - from.intensity) * e;
      },
      Ease.linear,
      'accent',
    );
  }

  // ----------------------------------------------------------------- helpers
  private get s(): State {
    return store.get();
  }

  /** Portrait phones use the high framing (text sits below the car); everything else is centred. */
  private overviewSpot(): Spot {
    const portrait = innerHeight > innerWidth;
    return this.s.skin === 'mobile' && portrait ? this.presets.overviewMobile : this.presets.overview;
  }

  private presetFor(id: SectionId): Spot {
    switch (id) {
      case 'overview':
        return this.overviewSpot();
      case 'specs':
        return this.presets.specs;
      case 'interior':
        return this.presets.interior;
      case 'wheels':
        return this.presets.wheels;
      case 'lights':
        return this.presets.lights;
      case 'trunk':
        return this.presets.trunk;
    }
  }

  private fly(spot: Spot) {
    void this.rig.flyTo(spot, 1000, Ease.cubicInOut);
  }

  private watchSkin() {
    const mq = matchMedia('(pointer: coarse) and (max-width: 900px)');
    let portrait = innerHeight > innerWidth;
    const apply = () => {
      // landscape phones are short but wide: still the mobile skin
      const skin = mq.matches || innerWidth < 768 || (matchMedia('(pointer: coarse)').matches && innerHeight < 500) ? 'mobile' : 'desktop';
      const nowPortrait = innerHeight > innerWidth;
      const changed = skin !== this.s.skin || nowPortrait !== portrait;
      portrait = nowPortrait;
      if (!changed) return;
      if (skin !== this.s.skin) store.set({ skin, mobileMenu: null });
      // re-frame the car after a skin change or a phone rotation
      if (this.s.introDone && this.s.section === 'overview' && !this.s.panel && this.presets) this.fly(this.overviewSpot());
    };
    mq.addEventListener('change', apply);
    window.addEventListener('resize', apply);
    apply();
  }

  private async checkXR() {
    try {
      this.xrSupported = !!(await navigator.xr?.isSessionSupported('immersive-vr'));
    } catch {
      this.xrSupported = false;
    }
    this.ui.setVRAvailable(this.xrSupported);
  }

  private closeAutoRoof() {
    if (this.autoRoof && this.s.roof) {
      store.set({ roof: false });
      void this.car.animate('roof', false);
    }
    this.autoRoof = false;
  }

  // ----------------------------------------------------------------- actions
  selectSection(id: SectionId): void {
    if (!this.s.introDone) return;
    this.closeAutoRoof();
    store.set({ section: id, panel: null, specsPage: 0, engineInfo: false });
    this.fly(this.presetFor(id));
    this.ui.setWord(SECTIONS.find((x) => x.id === id)!.word);
    sound.play('woosh');
    // the TRUNK view opens the lid; the trunk button / hotspot closes it again
    if (id === 'trunk' && !this.s.trunk) {
      store.set({ trunk: true });
      void this.car.animate('trunk', true);
    }
  }

  openPanel(p: PanelId, moveCamera: boolean): void {
    if (!this.s.introDone || this.s.mode === 'night') return;
    if (this.s.panel === p) return this.closePanel();
    if (p !== 'interior') this.closeAutoRoof();
    const patch: Partial<State> = { panel: p };
    if (this.s.section === 'specs') patch.section = 'overview';
    store.set(patch);
    if (patch.section) this.ui.setWord('OVERVIEW');
    // the targa roof hides the seats from the top-down interior camera
    if (p === 'interior' && !this.s.roof) {
      this.autoRoof = true;
      store.set({ roof: true });
      void this.car.animate('roof', true);
    }
    if (moveCamera) {
      const id: PresetId = p === 'paint' ? 'paint' : p === 'interior' ? 'interiorColour' : 'wheels';
      this.fly(this.presets[id]);
    }
    sound.play('woosh');
  }

  closePanel(): void {
    this.closeAutoRoof();
    store.set({ panel: null });
  }

  choose(p: PanelId, i: number): void {
    const opts = PANELS[p].options;
    if (!opts[i]) return;
    if (p === 'paint') {
      store.set({ paint: i });
      this.car.applyVariant('paint', PAINTS[i]);
      sound.play('click');
    } else if (p === 'interior') {
      store.set({ interior: i });
      this.car.applyVariant('interior', INTERIORS[i]);
      sound.play('leather');
    } else {
      store.set({ wheels: i });
      sound.play('wheel');
      setTimeout(() => this.car.applyVariant('rims', WHEELS[store.get().wheels]), 500);
    }
  }

  toggle(what: Toggleable, moveCamera: boolean): void {
    if (!this.s.introDone) return;
    const on = !this.s[what];
    store.set({ [what]: on, panel: null } as Partial<State>);
    if (what === 'roof') this.autoRoof = false;
    else this.closeAutoRoof();
    if (what === 'lights') {
      void this.car.setLights(on);
      sound.play('light');
      if (moveCamera) this.fly(this.presets.lights);
    } else {
      void this.car.animate(what, on);
      sound.play(what === 'roof' ? 'roof' : 'door');
      const PRESET: Record<Exclude<Toggleable, 'lights'>, PresetId> = {
        doors: 'doorsOpen',
        roof: 'roofOpen',
        hood: 'hoodOpen',
        engine: 'engineBay',
        trunk: 'trunk',
      };
      // the engine always gets its camera + info card when it opens
      if (what === 'engine') {
        // the engine runs (ignition → idle loop) while its cover is open
        if (on) sound.engineStart();
        else sound.engineStop();
        store.set({ engineInfo: on, ...(on && this.s.section === 'specs' ? { section: 'overview' } : {}) });
        if (on) this.fly(this.engineSpot());
      } else if (moveCamera) this.fly(this.presets[PRESET[what]]);
    }
  }

  /** On phones the info sheet covers the lower half: pull back and lift the car in frame. */
  private engineSpot(): Spot {
    const s = this.presets.engineBay;
    if (this.s.skin !== 'mobile') return s;
    return { ...s, target: s.target.clone().add(new THREE.Vector3(0, -0.9, 0)), dist: s.dist * 1.45 };
  }

  hideEngineInfo(): void {
    store.set({ engineInfo: false });
  }

  private onHotspot(a: HotspotAction) {
    if (a.type === 'panel') this.openPanel(a.panel, false);
    else this.toggle(a.what, false);
  }

  toggleNight(): void {
    if (!this.s.introDone) return;
    const night = this.s.mode === 'day';
    this.closeAutoRoof();
    store.set({ mode: night ? 'night' : 'day', panel: null, lights: night, engineInfo: false });
    void this.rampLights(night ? 'night' : 'day', 1000);
    const car = this.car;
    const from = night ? 0 : 1;
    void tween(1000, (e) => car.setNight(from + ((night ? 1 : 0) - from) * e), Ease.linear, 'nightglow');
    void car.setLights(night);
    sound.play('light');
  }

  toggleClean(): void {
    if (!this.s.introDone) return;
    const clean = !this.s.clean;
    store.set({ clean });
    this.hotspots.setVisible(!clean);
    sound.play('menu');
  }

  reset(): void {
    if (!this.s.introDone) return;
    this.closeAutoRoof();
    store.set({ paint: 0, interior: 0, wheels: 0, panel: null });
    this.car.applyVariant('paint', PAINTS[0]);
    this.car.applyVariant('interior', INTERIORS[0]);
    this.car.applyVariant('rims', WHEELS[0]);
    this.fly(this.overviewSpot());
    sound.play('reset');
  }

  toggleMobileMenu(m: 'views' | 'customize'): void {
    if (!this.s.introDone) return;
    this.closeAutoRoof();
    store.set({ mobileMenu: this.s.mobileMenu === m ? null : m, panel: null });
    sound.play('menu');
  }

  specsPage(delta: number): void {
    const p = Math.max(0, Math.min(1, this.s.specsPage + delta));
    if (p !== this.s.specsPage) {
      store.set({ specsPage: p });
      sound.play('click');
    }
  }

  async vr(): Promise<void> {
    if (!this.xrSupported || !navigator.xr) return;
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    const r = this.stage.renderer;
    r.xr.setReferenceSpaceType('local-floor');
    await r.xr.setSession(session);
    // stand where the Overview camera is, facing the car
    const p = this.stage.camera.position;
    const yaw = Math.atan2(p.x, p.z);
    const base = r.xr.getReferenceSpace();
    if (base) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      const off = new XRRigidTransform({ x: p.x, y: 0, z: p.z }, { x: q.x, y: q.y, z: q.z, w: q.w });
      r.xr.setReferenceSpace(base.getOffsetReferenceSpace(off.inverse));
    }
    this.hotspots.setVisible(false);
    session.addEventListener('end', () => this.hotspots.setVisible(!this.s.clean));
  }

  fullscreen(): void {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  }

  mute(): void {
    this.setSoundOff('sound', !this.s.muted);
  }

  /** Master volume (0..1) for everything. Moving it up also lifts "Sound off". */
  setVolume(v: number): void {
    store.set({ volume: v, ...(this.s.muted && v > 0 ? { muted: false } : {}) });
    sound.setMuted(this.s.muted);
    sound.setVolume(v);
  }

  toggleSoundMenu(): void {
    store.set({ soundMenu: !this.s.soundMenu });
  }

  closeSoundMenu(): void {
    if (this.s.soundMenu) store.set({ soundMenu: false });
  }

  /** "Music off" silences only the background music; "Sound off" silences everything. */
  setSoundOff(kind: 'music' | 'sound', off: boolean): void {
    if (kind === 'music') {
      store.set({ musicOff: off });
      sound.setMusicOff(off);
    } else {
      store.set({ muted: off });
      sound.setMuted(off);
    }
  }

  /** #view=interior&paint=1&interior=2&wheels=1&night=1 */
  private applyDeepLink() {
    const h = new URLSearchParams(location.hash.slice(1));
    const idx = (k: string, list: unknown[]) => {
      const v = Number(h.get(k));
      return Number.isInteger(v) && v >= 0 && v < list.length ? v : null;
    };
    const paint = idx('paint', PAINTS);
    if (paint !== null) this.choose('paint', paint);
    const interior = idx('interior', INTERIORS);
    if (interior !== null) this.choose('interior', interior);
    const wheels = idx('wheels', WHEELS);
    if (wheels !== null) this.choose('wheels', wheels);
    const view = h.get('view') as SectionId | null;
    if (view && SECTIONS.some((x) => x.id === view)) this.selectSection(view);
    if (h.get('night') === '1') this.toggleNight();
  }
}
