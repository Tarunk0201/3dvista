import { CONTENT, SECTIONS, PANELS, SPECS, DESCRIPTION, PAINTS } from '../config/content';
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

export type Toggleable = 'doors' | 'roof' | 'trunk' | 'lights';
const TOGGLES: Toggleable[] = ['doors', 'roof', 'trunk', 'lights'];
type CustomId = PanelId | Toggleable;
const CUSTOM: { id: CustomId; icon: keyof typeof ICONS; label: string }[] = [
  { id: 'paint', icon: 'paint', label: 'Paint colour' },
  { id: 'interior', icon: 'seat', label: 'Interior colour' },
  { id: 'wheels', icon: 'wheel', label: 'Wheels' },
  { id: 'doors', icon: 'door', label: 'Open / close doors' },
  { id: 'roof', icon: 'roof', label: 'Open / close targa roof' },
  { id: 'trunk', icon: 'trunk', label: 'Open / close trunk' },
  { id: 'lights', icon: 'lights', label: 'Lights on / off' },
];
const isToggle = (id: CustomId): id is Toggleable => (TOGGLES as string[]).includes(id);

export class UI {
  private body = document.body;
  private renderedPanel: PanelId | null = null;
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
    $('#loader').innerHTML = `<div class="bars"><i></i><i></i><i></i></div><div class="progress"><b></b></div>`;
    const gate = $('#gate');
    gate.innerHTML = `<button class="gate-btn" type="button">${CONTENT.start}</button>`;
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
      (s) => `<button class="nav-item" type="button" data-section="${s.id}">
        <span class="radio"></span><span class="lbl d">${s.label}</span><span class="lbl m">${s.mobileLabel}</span></button>`,
    ).join('');
    const custom = CUSTOM.map(
      (c) => `<button class="cbtn" type="button" data-c="${c.id}" aria-label="${c.label}" title="${c.label}">${ICONS[c.icon]}</button>`,
    ).join('');
    const specCols = SPECS.map(
      (col) =>
        `<div class="spec-col">${col
          .map((r) => `<div class="spec"><div class="k">${esc(r.label)}</div><div class="v">${esc(r.value)}</div></div>`)
          .join('')}</div>`,
    ).join('');
    const desc = DESCRIPTION.map((d) => `<h4>${esc(d.heading)}</h4><p>${esc(d.text)}</p>`).join('');

    ui.innerHTML = `
      <div class="title"><h1>${CONTENT.model}</h1><h2></h2></div>
      <div class="monogram" aria-hidden="true">${monogram()}</div>
      <nav class="nav" aria-label="Views">${nav}</nav>
      <div class="custom" role="toolbar" aria-label="Customize">${custom}</div>
      <div class="bl">
        <button class="bl-night" type="button" aria-label="Night mode"></button>
        <button class="bl-eye" type="button" aria-label="Hide interface"></button>
        <button class="bl-reset" type="button" aria-label="Reset">${ICONS.reset}</button>
      </div>
      <button class="vr" type="button" aria-label="Enter VR">${ICONS.vr}</button>
      <a class="credit" href="${CONTENT.brandUrl}" target="_blank" rel="noopener"><small>Created by:</small><span>${CONTENT.brandLine}</span></a>
      <div class="panel" role="dialog" aria-label="Configurator">
        <div class="card"><div class="swatches"></div><button class="close" type="button" aria-label="Close">${ICONS.close}</button></div>
        <div class="heading"><div class="h1"></div><div class="h2"></div></div>
      </div>
      <section class="specs" aria-label="Specifications">
        <div class="pages">
          <div class="page p1"><h3>SPECIFICATIONS</h3><div class="spec-grid">${specCols}</div></div>
          <div class="page p2"><h3>DESCRIPTION</h3><div class="desc">${desc}</div></div>
        </div>
        <div class="arrows">
          <button class="prev" type="button" aria-label="Previous page">${ICONS.arrowLeft}</button>
          <button class="next" type="button" aria-label="Next page">${ICONS.arrowRight}</button>
        </div>
      </section>
      <div class="m-info"><h3>${CONTENT.mobileInfo.heading.join('<br>')}</h3><p>${CONTENT.mobileInfo.body}</p></div>
      <div class="m-bar">
        <button class="m-reset" type="button" aria-label="Reset">${ICONS.reset}</button>
        <button class="m-eye" type="button" aria-label="Hide hotspots"></button>
        <button class="m-round m-views" type="button" aria-label="Views">${ICONS.search}</button>
        <button class="m-round m-custom" type="button" aria-label="Customize">${ICONS.sliders}</button>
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
    on('.specs .prev', () => this.a.specsPage(-1));
    on('.specs .next', () => this.a.specsPage(1));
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
  }

  showGate(): void {
    $('#loader').classList.add('done');
    setTimeout(() => $('#gate').classList.add('ready'), 100);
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
      if (id === 'lights') el.innerHTML = s.lights ? ICONS.lightsOff : ICONS.lights;
      else if (isToggle(id)) el.classList.toggle('toggled', pressed);
    });

    $('#ui .title h2').textContent = `${CONTENT.year}. ${PAINTS[s.paint].subtitle}`;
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
    }

    $('.specs .pages').dataset.page = String(s.specsPage);
    $<HTMLButtonElement>('.specs .prev').disabled = s.specsPage === 0;
    $<HTMLButtonElement>('.specs .next').disabled = s.specsPage === 1;
    $('#ctxmenu [data-cmd=mute]').textContent = s.muted ? 'Unmute' : 'Mute';
    $('#ctxmenu [data-cmd=fullscreen]').textContent = s.fullscreen ? 'Exit fullscreen' : 'Enter fullscreen';
  }

  private renderPanel(p: PanelId) {
    this.renderedPanel = p;
    const cfg = PANELS[p];
    const panel = $('#ui .panel');
    panel.dataset.panel = p;
    $('.heading .h1', panel).textContent = cfg.heading[0];
    $('.heading .h2', panel).textContent = cfg.heading[1];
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

function monogram(): string {
  // PLACEHOLDER mark — replace with your own logo
  return `<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="none" stroke="#fff" stroke-width="2"/><text x="24" y="30" text-anchor="middle" font-family="League Spartan, sans-serif" font-weight="700" font-size="17" fill="#fff">YS</text></svg>`;
}
