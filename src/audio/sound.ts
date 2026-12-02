// PLACEHOLDER sound effects, synthesised with WebAudio so the project ships with
// no audio files. To use real recordings, drop MP3s in public/audio/ and map
// them in FILES below. A file, when present, takes priority over the synth.

export type Sfx =
  | 'woosh'
  | 'click'
  | 'menu'
  | 'door'
  | 'roof'
  | 'light'
  | 'reset'
  | 'wheel'
  | 'leather'
  | 'sting'
  | 'starter';

const FILES: Partial<Record<Sfx, string>> = {
  // woosh: 'audio/woosh.mp3',
};

class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<Sfx, AudioBuffer>();
  private live = new Set<AudioScheduledSourceNode>();
  private muted = false;

  /** Must be called from a user gesture (the gate click). */
  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.master.gain.value = this.muted ? 0 : 1;
      void this.loadFiles();
    }
    void this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.02);
  }

  /** Stop everything currently playing (used by "Skip intro"). */
  stopAll(): void {
    for (const n of this.live) {
      try {
        n.stop();
      } catch {
        /* already stopped */
      }
    }
    this.live.clear();
  }

  play(name: Sfx): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const buf = this.buffers.get(name);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.master);
      this.track(src);
      src.start();
      return;
    }
    const t = ctx.currentTime + 0.005;
    switch (name) {
      case 'woosh':
        return this.noiseSweep(t, 0.5, 350, 2600, 500, 0.22);
      case 'click':
        return this.blip(t, 1800, 0.03, 0.12, 'square');
      case 'menu':
        this.blip(t, 900, 0.035, 0.1, 'sine');
        return this.blip(t + 0.05, 1350, 0.035, 0.08, 'sine');
      case 'light':
        this.blip(t, 2400, 0.012, 0.18, 'square');
        return this.noiseBurst(t, 0.03, 4000, 0.12);
      case 'reset':
        return this.sweep(t, 300, 950, 0.28, 0.12);
      case 'leather':
        return this.noiseBurst(t, 0.22, 1100, 0.18);
      case 'wheel':
        this.blip(t, 320, 0.25, 0.12, 'square', 900);
        return this.blip(t + 0.02, 483, 0.2, 0.08, 'square', 1200);
      case 'door':
        return this.door(t);
      case 'roof':
        return this.motor(t, 1.0);
      case 'sting':
        return this.sting(t);
      case 'starter':
        return this.starter(t);
    }
  }

  // ---------------------------------------------------------------- synth parts
  private track(n: AudioScheduledSourceNode) {
    this.live.add(n);
    n.onended = () => this.live.delete(n);
  }

  private env(g: GainNode, t: number, peak: number, attack: number, dur: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  private noiseSource(dur: number): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const len = Math.ceil(ctx.sampleRate * dur);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource();
    s.buffer = b;
    this.track(s);
    return s;
  }

  private blip(t: number, f: number, dur: number, peak: number, type: OscillatorType, lp = 8000) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = lp;
    o.type = type;
    o.frequency.value = f;
    this.env(g, t, peak, 0.003, dur);
    o.connect(fl).connect(g).connect(this.master!);
    this.track(o);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private sweep(t: number, f0: number, f1: number, dur: number, peak: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, peak, 0.02, dur);
    o.connect(g).connect(this.master!);
    this.track(o);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noiseBurst(t: number, dur: number, lp: number, peak: number) {
    const ctx = this.ctx!;
    const s = this.noiseSource(dur + 0.05);
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = lp;
    const g = ctx.createGain();
    this.env(g, t, peak, 0.005, dur);
    s.connect(fl).connect(g).connect(this.master!);
    s.start(t);
  }

  private noiseSweep(t: number, dur: number, f0: number, fMid: number, f1: number, peak: number) {
    const ctx = this.ctx!;
    const s = this.noiseSource(dur + 0.05);
    const fl = ctx.createBiquadFilter();
    fl.type = 'bandpass';
    fl.Q.value = 1.2;
    fl.frequency.setValueAtTime(f0, t);
    fl.frequency.exponentialRampToValueAtTime(fMid, t + dur * 0.45);
    fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(this.master!);
    s.start(t);
  }

  private door(t: number) {
    this.blip(t, 2200, 0.02, 0.1, 'square'); // latch
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(110, t + 0.04);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.3);
    this.env(g, t + 0.04, 0.45, 0.005, 0.32);
    o.connect(g).connect(this.master!);
    this.track(o);
    o.start(t + 0.04);
    o.stop(t + 0.4);
    this.noiseBurst(t + 0.04, 0.15, 320, 0.25);
  }

  private motor(t: number, dur: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const fl = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 140;
    lfo.frequency.value = 9;
    lfoG.gain.value = 12;
    lfo.connect(lfoG).connect(o.frequency);
    fl.type = 'lowpass';
    fl.frequency.value = 700;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.08, t + 0.08);
    g.gain.setValueAtTime(0.08, t + dur - 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl).connect(g).connect(this.master!);
    this.track(o);
    this.track(lfo);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
  }

  private sting(t: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 1.8);
    g.gain.setValueAtTime(0.09, t + 3.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 7.5);
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.setValueAtTime(300, t);
    fl.frequency.exponentialRampToValueAtTime(2200, t + 3);
    fl.connect(g).connect(this.master!);
    for (const f of [55, 110, 164.8, 220, 329.6]) {
      for (const det of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = det;
        o.connect(fl);
        this.track(o);
        o.start(t);
        o.stop(t + 7.6);
      }
    }
  }

  private starter(t: number) {
    const ctx = this.ctx!;
    // crank: amplitude-modulated low buzz
    const crank = ctx.createOscillator();
    const am = ctx.createOscillator();
    const amG = ctx.createGain();
    const cg = ctx.createGain();
    crank.type = 'sawtooth';
    crank.frequency.value = 48;
    am.frequency.value = 11;
    amG.gain.value = 0.12;
    cg.gain.value = 0.12;
    am.connect(amG).connect(cg.gain);
    const cl = ctx.createBiquadFilter();
    cl.type = 'lowpass';
    cl.frequency.value = 500;
    crank.connect(cl).connect(cg).connect(this.master!);
    [crank, am].forEach((n) => {
      this.track(n);
      n.start(t);
      n.stop(t + 1.1);
    });
    // engine catch, rev, settle to idle
    const e = ctx.createOscillator();
    const e2 = ctx.createOscillator();
    const el = ctx.createBiquadFilter();
    const eg = ctx.createGain();
    e.type = 'sawtooth';
    e2.type = 'square';
    const t1 = t + 1.05;
    for (const [o, mul] of [
      [e, 1],
      [e2, 0.5],
    ] as const) {
      o.frequency.setValueAtTime(40 * mul, t1);
      o.frequency.exponentialRampToValueAtTime(130 * mul, t1 + 0.45);
      o.frequency.exponentialRampToValueAtTime(58 * mul, t1 + 1.6);
      o.connect(el);
      this.track(o);
      o.start(t1);
      o.stop(t1 + 4.2);
    }
    el.type = 'lowpass';
    el.frequency.setValueAtTime(900, t1);
    el.frequency.exponentialRampToValueAtTime(380, t1 + 2);
    eg.gain.setValueAtTime(0.0001, t1);
    eg.gain.exponentialRampToValueAtTime(0.28, t1 + 0.1);
    eg.gain.setValueAtTime(0.2, t1 + 2.5);
    eg.gain.exponentialRampToValueAtTime(0.0001, t1 + 4.1);
    el.connect(eg).connect(this.master!);
  }

  private async loadFiles() {
    const ctx = this.ctx!;
    for (const [name, url] of Object.entries(FILES) as [Sfx, string][]) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        this.buffers.set(name, await ctx.decodeAudioData(await res.arrayBuffer()));
      } catch {
        /* keep synth fallback */
      }
    }
  }
}

export const sound = new Sound();
