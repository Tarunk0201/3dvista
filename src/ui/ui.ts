import { CONTENT, SECTIONS, PANELS, SPECS, DESCRIPTION, PAINTS, ENGINE } from '../config/content';
import type { PanelId, SectionId, State } from '../core/store';
import { ICONS } from './icons';
import { tween, cancelGroup, Ease } from '../core/tween';

export interface Actions {
  start(): void;
  skipIntro(): void;
  selectSection(id: SectionId): void;
  openPanel(p: PanelId, moveCamera: boolean): void;
  closePanel(): void;
  choose(p: PanelId, i: number): void;
  toggle(what: Toggleable, moveCamera: boolean): void;
  hideEngineInfo(): void;
  toggleSoundMenu(): void;
  closeSoundMenu(): void;
  setSoundOff(kind: 'music' | 'sound', off: boolean): void;
  setVolume(v: number): void;
  toggleNight(): void;
  toggleClean(): void;
  reset(): void;
  toggleMobileMenu(m: 'views' | 'customize'): void;
  specsPage(delta: number): void;
  vr(): void;
  fullscreen(): void;
  mute(): void;
}

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) =>
  root.querySelector(sel) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export type Toggleable = 'doors' | 'roof' | 'hood' | 'engine' | 'trunk' | 'lights';
const TOGGLES: Toggleable[] = ['doors', 'roof', 'hood', 'engine', 'trunk', 'lights'];
type CustomId = PanelId | Toggleable;
const CUSTOM: { id: CustomId; icon: keyof typeof ICONS; label: string; short: string }[] = [
  { id: 'paint', icon: 'paint', label: 'Paint colour', short: 'Paint' },
  { id: 'interior', icon: 'seat', label: 'Interior colour', short: 'Interior' },
  { id: 'wheels', icon: 'wheel', label: 'Wheels', short: 'Wheels' },
  { id: 'doors', icon: 'door', label: 'Open / close doors', short: 'Doors' },
  { id: 'roof', icon: 'roof', label: 'Open / close targa roof', short: 'Roof' },
  { id: 'hood', icon: 'bonnet', label: 'Open / close front bonnet', short: 'Bonnet' },
  { id: 'engine', icon: 'engine', label: 'Open / close engine cover', short: 'Engine' },
  { id: 'trunk', icon: 'trunk', label: 'Open / close trunk', short: 'Trunk' },
  { id: 'lights', icon: 'lights', label: 'Lights on / off', short: 'Lights' },
];
const cap = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const isToggle = (id: CustomId): id is Toggleable => (TOGGLES as string[]).includes(id);

export class UI {
  private body = document.body;
  private renderedPanel: PanelId | null = null;
  private specsPage = 0;
  private word = '';
  private wordSeq = 0;
  readonly fadeEl = $('#fade');
  readonly flashEl = $('#flash');

  constructor(private a: Actions) {
    this.buildBackdrop();
    this.buildLoaderAndGate();
    this.buildIntro();
    this.buildShowroom();
    this.buildContextMenu();
    window.addEventListener('resize', () => this.fitWord());
  }

  // ------------------------------------------------------------------ building
  private buildBackdrop() {
    $('#backdrop').innerHTML = `
      <div class="bd-day">
        <div class="bd-word"><span></span></div>
        <div class="bd-reflect"><span></span></div>
      </div>
      <div class="bd-mobile"></div>
      <div class="bd-night"></div>`;
  }

  private buildLoaderAndGate() {
    $('#loader').innerHTML = `
      <div class="ld-brand">${CONTENT.model}</div>
      <div class="progress"><b></b></div>
      <div class="ld-pct">0%</div>`;
    const gate = $('#gate');
    gate.innerHTML = `
      <div class="gate-inner">
        <div class="make">${CONTENT.make}</div>
        <h1>${CONTENT.modelName}</h1>
        <button class="gate-btn" type="button">${CONTENT.start}<span>${ICONS.arrowRight}</span></button>
        <p class="hint">Sound on — drag to rotate, scroll to zoom</p>
      </div>`;
    $('.gate-btn', gate).addEventListener('click', () => this.a.start());
  }

  private buildIntro() {
    const t = CONTENT.intro;
    $('#intro-ui').innerHTML = `
      <div class="intro-bl">
        <div class="rt">${CONTENT.realtime}</div>
        <button class="skip" type="button">${CONTENT.skip}</button>
      </div>
      <div class="intro-text t1"><div class="l1">${t.text1[0]}</div><div class="l2">${t.text1[1]}</div></div>
      <div class="intro-text t2"><div class="l2">${t.text2[0]}</div><div class="l1">${t.text2[1]}</div></div>
      <div class="intro-text t3"><div class="l2">${t.text3[0]}</div><div class="l1">${t.text3[1]}</div></div>`;
    $('#intro-ui .skip').addEventListener('click', () => this.a.skipIntro());
  }

  private buildShowroom() {
    const ui = $('#ui');
    const nav = SECTIONS.map(
      (s, i) => `<button class="nav-item" type="button" data-section="${s.id}">
        <span class="num">0${i + 1}</span><span class="lbl d">${cap(s.label)}</span><span class="lbl m">${s.mobileLabel}</span></button>`,
    ).join('');
    const custom = CUSTOM.map(
      (c) => `<button class="cbtn" type="button" data-c="${c.id}" aria-label="${c.label}">
        <span class="cl">${c.short}</span><i class="ic">${ICONS[c.icon]}</i></button>`,
    ).join('');
    const specTiles = SPECS.flat()
      .map((r) => `<div class="spec"><div class="k">${esc(r.label)}</div><div class="v">${esc(r.value)}</div></div>`)
      .join('');
    const desc = DESCRIPTION.map((d) => `<h4>${esc(d.heading)}</h4><p>${esc(d.text)}</p>`).join('');

    ui.innerHTML = `
      <header class="title">
        <div class="make">${CONTENT.make}</div>
        <h1>${CONTENT.modelName}</h1>
        <h2><i class="dot"></i><span></span></h2>
      </header>
      <div class="toolbar" role="toolbar" aria-label="View options">
        <button class="tb bl-night" type="button" aria-label="Night mode" data-tip="Night mode"></button>
        <button class="tb bl-eye" type="button" aria-label="Hide interface" data-tip="Clean view"></button>
        <button class="tb bl-reset" type="button" aria-label="Reset" data-tip="Reset">${ICONS.reset}</button>
        <span class="sep"></span>
        <button class="tb tb-mute" type="button" aria-label="Sound" data-tip="Sound"></button>
        <button class="tb tb-fs" type="button" aria-label="Fullscreen" data-tip="Fullscreen">${ICONS.fullscreen}</button>
        <button class="tb vr" type="button" aria-label="Enter VR" data-tip="VR">${ICONS.vr}</button>
      </div>
      <div class="sound-menu" role="dialog" aria-label="Sound">
        <label><input type="checkbox" data-k="music"><span class="box"></span>Music off</label>
        <label><input type="checkbox" data-k="sound"><span class="box"></span>Sound off</label>
        <div class="vol">
          <div class="vol-head"><span>Volume</span><span class="vol-val"></span></div>
          <input type="range" min="0" max="100" step="1" aria-label="Master volume">
        </div>
      </div>
      <nav class="nav" aria-label="Views">${nav}</nav>
      <div class="custom" role="toolbar" aria-label="Customize">${custom}</div>
      <a class="credit" href="${CONTENT.brandUrl}" target="_blank" rel="noopener">Created by <b>${CONTENT.brandLine}</b></a>
      <div class="panel glass" role="dialog" aria-label="Configurator">
        <div class="heading"><div class="h1"></div><div class="h2"></div><div class="count"></div></div>
        <div class="swatches"></div>
        <button class="close" type="button" aria-label="Close">${ICONS.close}</button>
      </div>
      <section class="specs glass" aria-label="Specifications">
        <div class="tabs" role="tablist">
          <button class="tab" type="button" role="tab" data-page="0">Specifications</button>
          <button class="tab" type="button" role="tab" data-page="1">Description</button>
        </div>
        <div class="pages">
          <div class="page p1"><div class="spec-grid">${specTiles}</div></div>
          <div class="page p2"><div class="desc">${desc}</div></div>
        </div>
      </section>
      <section class="engine-card glass" aria-label="Engine">
        <div class="ec-head">
          <div><div class="h1">Engine</div><div class="h2">${esc(ENGINE.title)}</div></div>
          <button class="close" type="button" aria-label="Close engine info">${ICONS.close}</button>
        </div>
        <div class="ec-body">
          <p>${esc(ENGINE.intro)}</p>
          <div class="spec-grid">${ENGINE.rows
            .map((r) => `<div class="spec"><div class="k">${esc(r.label)}</div><div class="v">${esc(r.value)}</div></div>`)
            .join('')}</div>
        </div>
      </section>
      <div class="m-info glass"><h3>${CONTENT.mobileInfo.heading.join(' ')}</h3><p>${CONTENT.mobileInfo.body}</p></div>
      <div class="m-bar glass">
        <button class="m-reset" type="button" aria-label="Reset">${ICONS.reset}</button>
        <button class="m-eye" type="button" aria-label="Hide hotspots"></button>
        <button class="m-round m-views" type="button" aria-label="Views">${ICONS.search}</button>
        <button class="m-round m-custom" type="button" aria-label="Customize">${ICONS.sliders}</button>
        <button class="m-sound" type="button" aria-label="Sound"></button>
        <button class="m-night" type="button" aria-label="Night mode"></button>
      </div>`;

    ui.querySelectorAll<HTMLButtonElement>('.nav-item').forEach((b) =>
      b.addEventListener('click', () => this.a.selectSection(b.dataset.section as SectionId)),
    );
    ui.querySelectorAll<HTMLButtonElement>('.cbtn').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.c as CustomId;
        if (isToggle(id)) this.a.toggle(id, true);
        else this.a.openPanel(id, true);
      }),
    );
    const on = (sel: string, f: () => void) =>
      ui.querySelectorAll<HTMLElement>(sel).forEach((el) => el.addEventListener('click', f));
    on('.bl-night, .m-night', () => this.a.toggleNight());
    on('.bl-eye, .m-eye', () => this.a.toggleClean());
    on('.bl-reset, .m-reset', () => this.a.reset());
    on('.vr', () => this.a.vr());
    on('.panel .close', () => this.a.closePanel());
    on('.engine-card .close', () => this.a.hideEngineInfo());
    on('.tb-mute, .m-sound', () => this.a.toggleSoundMenu());
    ui.querySelectorAll<HTMLInputElement>('.sound-menu input').forEach((cb) =>
      cb.addEventListener('change', () => this.a.setSoundOff(cb.dataset.k as 'music' | 'sound', cb.checked)),
    );
    $<HTMLInputElement>('.sound-menu .vol input', ui).addEventListener('input', (e) =>
      this.a.setVolume(Number((e.target as HTMLInputElement).value) / 100),
    );
    // click anywhere else / Escape closes the sound menu
    window.addEventListener('pointerdown', (e) => {
      const t = e.target as Element;
      if (!t.closest('.sound-menu, .tb-mute, .m-sound')) this.a.closeSoundMenu();
    });
    window.addEventListener('keydown', (e) => e.key === 'Escape' && this.a.closeSoundMenu());
    on('.tb-fs', () => this.a.fullscreen());
    ui.querySelectorAll<HTMLButtonElement>('.specs .tab').forEach((t) =>
      t.addEventListener('click', () => this.a.specsPage(Number(t.dataset.page) - this.specsPage)),
    );
    on('.m-views', () => this.a.toggleMobileMenu('views'));
    on('.m-custom', () => this.a.toggleMobileMenu('customize'));
  }

  private buildContextMenu() {
    const m = $('#ctxmenu');
    m.innerHTML = `
      <button type="button" data-cmd="fullscreen">Enter fullscreen</button>
      <button type="button" data-cmd="mute">Mute</button>
      <hr><div class="ver">Jalpa Viewer 1.0 · three.js</div>`;
    const hide = () => m.classList.remove('open');
    m.querySelector('[data-cmd=fullscreen]')!.addEventListener('click', () => {
      hide();
      this.a.fullscreen();
    });
    m.querySelector('[data-cmd=mute]')!.addEventListener('click', () => {
      hide();
      this.a.mute();
    });
    $('#canvas-host').addEventListener('contextmenu', (e) => {
      e.preventDefault();
      m.classList.add('open');
      const w = m.offsetWidth || 180;
      const h = m.offsetHeight || 100;
      m.style.left = `${Math.min(e.clientX, innerWidth - w - 4)}px`;
      m.style.top = `${Math.min(e.clientY, innerHeight - h - 4)}px`;
    });
    window.addEventListener('pointerdown', (e) => {
      if (!m.contains(e.target as Node)) hide();
    });
    window.addEventListener('keydown', (e) => e.key === 'Escape' && hide());
  }

  // ------------------------------------------------------------------ loader/gate
  setProgress(p: number): void {
    $<HTMLElement>('#loader .progress b').style.transform = `scaleX(${p})`;
    $('#loader .ld-pct').textContent = `${Math.round(p * 100)}%`;
  }

  showGate(): void {
    $('#loader').classList.add('done');
    setTimeout(() => $('#gate').classList.add('ready'), 550); // after the loader fade
  }

  hideGate(): void {
    $('#gate').classList.add('gone');
  }

  // ------------------------------------------------------------------ intro bits
  introChrome(show: boolean): void {
    $('#intro-ui .intro-bl').classList.toggle('show', show);
  }

  introText(n: 1 | 2 | 3, show: boolean): void {
    $(`#intro-ui .t${n}`).classList.toggle('show', show);
  }

  hideIntroAll(): void {
    this.introChrome(false);
    ([1, 2, 3] as const).forEach((n) => this.introText(n, false));
    cancelGroup('flash');
    this.flashEl.style.opacity = '0';
  }

  /** Fade the black overlay to `to` (0..1). */
  fade(to: number, ms: number, group = 'intro'): Promise<void> {
    const from = parseFloat(this.fadeEl.style.opacity || '0');
    return tween(ms, (e) => (this.fadeEl.style.opacity = String(from + (to - from) * e)), Ease.linear, group);
  }

  setFade(v: number): void {
    this.fadeEl.style.opacity = String(v);
  }

  async flash(): Promise<void> {
    const el = this.flashEl;
    await tween(120, (e) => (el.style.opacity = String(0.3 * e)), Ease.linear, 'flash');
    await tween(700, (e) => (el.style.opacity = String(0.3 * (1 - e))), Ease.cubicOut, 'flash');
  }

  // ------------------------------------------------------------------ backdrop
  setWord(word: string, animate = true): void {
    if (word === this.word) return;
    this.word = word;
    const seq = ++this.wordSeq;
    const spans = document.querySelectorAll<HTMLElement>('#backdrop .bd-word span, #backdrop .bd-reflect span');
    const apply = () => {
      if (seq !== this.wordSeq) return;
      spans.forEach((s) => (s.textContent = word));
      this.fitWord();
      spans.forEach((s) => s.classList.remove('out'));
    };
    if (!animate) return apply();
    spans.forEach((s) => s.classList.add('out'));
    setTimeout(apply, 250);
  }

  /** Giant word: ~22vh tall, but never wider than 84% of the viewport. */
  private fitWord() {
    const spans = document.querySelectorAll<HTMLElement>('#backdrop .bd-word span, #backdrop .bd-reflect span');
    const base = innerHeight * 0.29;
    spans.forEach((s) => (s.style.fontSize = `${base}px`));
    const w = spans[0]?.scrollWidth ?? 0;
    const max = innerWidth * 0.84;
    if (w > max) spans.forEach((s) => (s.style.fontSize = `${(base * max) / w}px`));
  }

  // ------------------------------------------------------------------ state sync
  sync(s: State, prev: State | null): void {
    const b = this.body.classList;
    b.toggle('skin-mobile', s.skin === 'mobile');
    b.toggle('skin-desktop', s.skin === 'desktop');
    b.toggle('intro-done', s.introDone);
    b.toggle('night', s.mode === 'night');
    b.toggle('clean', s.clean);
    b.toggle('panel-open', s.panel !== null);
    b.toggle('specs-open', s.section === 'specs');
    b.toggle('engine-open', s.engineInfo && s.section !== 'specs');
    b.toggle('menu-views', s.mobileMenu === 'views');
    b.toggle('menu-customize', s.mobileMenu === 'customize');

    document.querySelectorAll<HTMLElement>('.nav-item').forEach((el) => {
      const on = el.dataset.section === s.section;
      el.classList.toggle('active', on);
      el.setAttribute('aria-pressed', String(on));
    });

    document.querySelectorAll<HTMLElement>('.cbtn').forEach((el) => {
      const id = el.dataset.c as CustomId;
      const pressed = isToggle(id) ? s[id] : s.panel === id;
      el.classList.toggle('active', s.panel === id);
      el.setAttribute('aria-pressed', String(pressed));
      if (id === 'lights') $('.ic', el).innerHTML = s.lights ? ICONS.lightsOff : ICONS.lights;
      if (isToggle(id)) el.classList.toggle('toggled', pressed);
    });

    const paint = PAINTS[s.paint];
    $('#ui .title h2 span').textContent = `${CONTENT.year} · ${paint.name.join(' ')}`;
    $('#ui .title h2 .dot').style.background = paint.dot ?? 'transparent';
    if (!prev || prev.muted !== s.muted) {
      const icon = s.muted ? ICONS.mute : ICONS.volume;
      $('#ui .tb-mute').innerHTML = icon;
      $('#ui .m-sound').innerHTML = icon;
    }
    b.toggle('sound-menu-open', s.soundMenu);
    $<HTMLInputElement>('.sound-menu input[data-k=music]').checked = s.musicOff;
    $<HTMLInputElement>('.sound-menu input[data-k=sound]').checked = s.muted;
    const vol = $<HTMLInputElement>('.sound-menu .vol input');
    const pct = Math.round(s.volume * 100);
    if (Number(vol.value) !== pct) vol.value = String(pct);
    vol.style.setProperty('--fill', `${pct}%`);
    $('.sound-menu .vol-val').textContent = `${pct}%`;
    $('.sound-menu .vol').classList.toggle('dim', s.muted);
    $('#ui .tb-mute').classList.toggle('toggled', s.soundMenu);
    $('#ui .m-sound').classList.toggle('toggled', s.soundMenu);
    const nightIcon = s.mode === 'night' ? ICONS.sun : ICONS.moon;
    const eyeIcon = s.clean ? ICONS.eyeOff : ICONS.eye;
    if (!prev || prev.mode !== s.mode) {
      $('#ui .bl-night').innerHTML = nightIcon;
      $('#ui .m-night').innerHTML = nightIcon;
    }
    if (!prev || prev.clean !== s.clean) {
      $('#ui .bl-eye').innerHTML = eyeIcon;
      $('#ui .m-eye').innerHTML = eyeIcon;
    }

    if (s.panel && s.panel !== this.renderedPanel) this.renderPanel(s.panel);
    if (s.panel) {
      const sel = s.panel === 'paint' ? s.paint : s.panel === 'interior' ? s.interior : s.wheels;
      document.querySelectorAll<HTMLElement>('.panel .swatch').forEach((el, i) => {
        el.classList.toggle('selected', i === sel);
        el.setAttribute('aria-pressed', String(i === sel));
      });
      // heading shows the selected option's name
      const opts = PANELS[s.panel].options;
      $('#ui .panel .heading .h2').textContent = opts[sel].name.join(' ');
      $('#ui .panel .heading .count').textContent = `${String(sel + 1).padStart(2, '0')} / ${String(opts.length).padStart(2, '0')}`;
    }

    this.specsPage = s.specsPage;
    $('.specs .pages').dataset.page = String(s.specsPage);
    document.querySelectorAll<HTMLElement>('.specs .tab').forEach((t) => {
      const on = Number(t.dataset.page) === s.specsPage;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', String(on));
    });
    $('#ui .tb-fs').classList.toggle('toggled', s.fullscreen);
    $('#ctxmenu [data-cmd=mute]').textContent = s.muted ? 'Unmute' : 'Mute';
    $('#ctxmenu [data-cmd=fullscreen]').textContent = s.fullscreen ? 'Exit fullscreen' : 'Enter fullscreen';
  }

  private renderPanel(p: PanelId) {
    this.renderedPanel = p;
    const cfg = PANELS[p];
    const panel = $('#ui .panel');
    panel.dataset.panel = p;
    $('.heading .h1', panel).textContent = cap(cfg.heading.join(' '));
    const sw = $('.swatches', panel);
    sw.innerHTML = cfg.options
      .map(
        (v, i) =>
          `<button class="swatch" type="button" data-i="${i}" style="background:${v.swatch}" aria-label="${v.name.join(' ')}"><span>${v.name[0]}<br>${v.name[1]}</span></button>`,
      )
      .join('');
    sw.querySelectorAll<HTMLButtonElement>('.swatch').forEach((el) =>
      el.addEventListener('click', () => this.a.choose(p, Number(el.dataset.i))),
    );
  }

  setVRAvailable(v: boolean): void {
    $('#ui .vr').classList.toggle('unavailable', !v);
  }
}
