// Tiny observable state store. Every UI element is re-synced from state.

export type SectionId = 'overview' | 'specs' | 'interior' | 'wheels' | 'lights' | 'trunk';
export type PanelId = 'paint' | 'interior' | 'wheels';

export interface State {
  introDone: boolean;
  skin: 'desktop' | 'mobile';
  mode: 'day' | 'night';
  section: SectionId;
  panel: PanelId | null;
  mobileMenu: 'views' | 'customize' | null;
  specsPage: number;
  paint: number;
  interior: number;
  wheels: number;
  doors: boolean;
  roof: boolean;
  trunk: boolean;
  hood: boolean;
  engine: boolean;
  /** engine info card visible (opens with the engine cover, can be dismissed) */
  engineInfo: boolean;
  lights: boolean;
  clean: boolean;
  muted: boolean; // all sound off
  musicOff: boolean; // background music only
  volume: number; // master volume 0..1
  soundMenu: boolean; // sound control popover open
  fullscreen: boolean;
}

export const initialState: State = {
  introDone: false,
  skin: 'desktop',
  mode: 'day',
  section: 'overview',
  panel: null,
  mobileMenu: null,
  specsPage: 0,
  paint: 0,
  interior: 0,
  wheels: 0,
  doors: false,
  roof: false,
  trunk: false,
  hood: false,
  engine: false,
  engineInfo: false,
  lights: false,
  clean: false,
  muted: false,
  musicOff: false,
  volume: 0.8,
  soundMenu: false,
  fullscreen: false,
};

type Listener = (s: State, prev: State) => void;

class Store {
  private s: State = { ...initialState };
  private subs = new Set<Listener>();
  get(): State {
    return this.s;
  }
  set(patch: Partial<State>): void {
    const prev = this.s;
    this.s = { ...prev, ...patch };
    this.subs.forEach((f) => f(this.s, prev));
  }
  subscribe(f: Listener): () => void {
    this.subs.add(f);
    return () => this.subs.delete(f);
  }
}

export const store = new Store();
