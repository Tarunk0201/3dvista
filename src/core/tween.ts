// Minimal tween engine driven by the render loop. Tweens are grouped so a whole
// sequence (e.g. the intro) can be cancelled at once. Cancelled tweens resolve
// immediately; sequences check their own "cancelled" flag after each await.

export type EaseFn = (t: number) => number;

export const Ease = {
  linear: (t: number) => t,
  quadIn: (t: number) => t * t,
  quadInOut: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  cubicInOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  cubicOut: (t: number) => 1 - Math.pow(1 - t, 3),
  quartOut: (t: number) => 1 - Math.pow(1 - t, 4),
} satisfies Record<string, EaseFn>;

export type EaseName = keyof typeof Ease;

interface Job {
  start: number;
  dur: number;
  ease: EaseFn;
  update: (v: number) => void;
  resolve: () => void;
  group: string;
}

const jobs = new Set<Job>();

export function tween(
  dur: number,
  update: (v: number) => void,
  ease: EaseFn = Ease.linear,
  group = 'default',
): Promise<void> {
  return new Promise((resolve) => {
    if (dur <= 0) {
      update(1);
      resolve();
      return;
    }
    jobs.add({ start: performance.now(), dur, ease, update, resolve, group });
  });
}

/** Tween a numeric property from its current value to `to`. */
export function tweenTo(
  get: () => number,
  set: (v: number) => void,
  to: number,
  dur: number,
  ease: EaseFn = Ease.linear,
  group = 'default',
): Promise<void> {
  const from = get();
  return tween(dur, (e) => set(from + (to - from) * e), ease, group);
}

export function wait(ms: number, group = 'default'): Promise<void> {
  return tween(ms, () => {}, Ease.linear, group);
}

export function cancelGroup(group: string): void {
  for (const j of [...jobs]) {
    if (j.group === group) {
      jobs.delete(j);
      j.resolve();
    }
  }
}

export function isGroupActive(group: string): boolean {
  for (const j of jobs) if (j.group === group) return true;
  return false;
}

export function tickTweens(now: number): void {
  for (const j of [...jobs]) {
    if (!jobs.has(j)) continue;
    const p = Math.min(1, Math.max(0, (now - j.start) / j.dur));
    j.update(j.ease(p));
    if (p >= 1) {
      jobs.delete(j);
      j.resolve();
    }
  }
}
