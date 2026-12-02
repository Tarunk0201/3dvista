// Line icons (24×24, stroke = currentColor). Original drawings for this project.
const svg = (body: string, fill = false) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  paint: svg(
    '<path d="M5.5 11.5 11 6l6.5 6.5-5.5 5.5a1.5 1.5 0 0 1-2.1 0L5.5 13.6a1.5 1.5 0 0 1 0-2.1Z"/><path d="M9 4.5 11 6.5"/><path d="M5.6 12.4h11.6"/><path d="M19.5 14.5s1.5 1.9 1.5 3a1.5 1.5 0 0 1-3 0c0-1.1 1.5-3 1.5-3Z"/><path d="M4 21h16" stroke-width="2.2"/>',
  ),
  seat: svg(
    '<path d="M9 3.5h3.5a1 1 0 0 1 1 1.1l-.9 8.4H8.2L8 4.6a1 1 0 0 1 1-1.1Z"/><path d="M7.5 13h8.8a1.5 1.5 0 0 1 1.4 2l-1 3a1.5 1.5 0 0 1-1.4 1H8.6a1.5 1.5 0 0 1-1.4-1.1l-.9-3.1A1.5 1.5 0 0 1 7.5 13Z"/><path d="M10 19v1.8M14.5 19v1.8"/>',
  ),
  wheel: svg(
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M12 3.5V10M12 14v6.5M3.5 12H10M14 12h6.5M6 6l4.6 4.6M13.4 13.4 18 18M18 6l-4.6 4.6M10.6 13.4 6 18"/>',
  ),
  door: svg(
    '<path d="M3.5 13.5 9.5 6h10a1 1 0 0 1 1 1v11.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1Z"/><path d="M3.5 13.5h17"/><path d="M14.5 15.8h3"/>',
  ),
  roof: svg(
    '<path d="M2.5 16.5v-2.2l2.4-.6 3.3-4.5a2 2 0 0 1 1.6-.8h5.1a2 2 0 0 1 1.6.8l3 4.4 1.9.5a1 1 0 0 1 .8 1v1.4"/><path d="M2.5 16.5h19"/><circle cx="7" cy="17" r="1.7"/><circle cx="17" cy="17" r="1.7"/><path d="M9.5 5.2h5.5" stroke-dasharray="1.5 1.5"/><path d="m12.2 3 .1 3.5"/>',
  ),
  trunk: svg(
    '<path d="M3 17.5v-3.2a1 1 0 0 1 .7-1l2.3-.8h12l2.3.8a1 1 0 0 1 .7 1v3.2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/><path d="M6 12.5 9 4.5l10 3.5-1 4.5"/><path d="M5.5 15.5h2.5M16 15.5h2.5"/>',
  ),
  bonnet: svg(
    '<path d="M21 17.5v-3.2a1 1 0 0 0-.7-1L18 12.5H6l-2.3.8a1 1 0 0 0-.7 1v3.2a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1Z"/><path d="M18 12.5 15 4.5 5 8l1 4.5"/><path d="M5.5 15.5h2.5M16 15.5h2.5"/>',
  ),
  engine: svg(
    '<path d="M7 8h8l2 2h2v3h2v-2M19 13v3h-2l-2 2H8l-2-2H4v-6h3Z"/><path d="M9 8V5.5h4V8M10.5 5.5V4"/>',
  ),
  lights: svg(
    '<path d="M12.5 5.5c-3.8 0-6 2.7-6 6.5s2.2 6.5 6 6.5Z"/><path d="M15.5 7.5H21M15.5 10.5H21M15.5 13.5H21M15.5 16.5H21"/>',
  ),
  lightsOff: svg(
    '<path d="M12.5 5.5c-3.8 0-6 2.7-6 6.5s2.2 6.5 6 6.5Z"/><path d="M15.5 8.5 21 7M15.5 11 21 10.5M15.5 13.5l5.5.5M15.5 16l5.5 1.5" opacity=".45"/>',
  ),
  moon: svg('<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"/>'),
  sun: svg(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  ),
  eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: svg(
    '<path d="M9.9 5.7A9.5 9.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.6 3.4M6.6 6.6C3.9 8.4 2.5 12 2.5 12S6 18.5 12 18.5a9 9 0 0 0 5.4-1.7"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m3 3 18 18"/>',
  ),
  reset: svg('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4v4h4"/>'),
  search: svg('<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5.5 5.5"/>'),
  sliders: svg(
    '<path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  ),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  arrowLeft: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  arrowRight: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  vr: svg(
    '<path d="M3.5 8.5a1.5 1.5 0 0 1 1.5-1.5h14a1.5 1.5 0 0 1 1.5 1.5v6.5a1.5 1.5 0 0 1-1.5 1.5h-3.6l-1.9-2.6a1.9 1.9 0 0 0-3 0l-1.9 2.6H5a1.5 1.5 0 0 1-1.5-1.5Z"/><circle cx="8" cy="11.5" r="1.6"/><circle cx="16" cy="11.5" r="1.6"/>',
  ),
  plus: svg('<path d="M12 6.5v11M6.5 12h11"/>'),
  power: svg('<path d="M12 4.5v7"/><path d="M7.8 7.4a6.5 6.5 0 1 0 8.4 0"/>'),
  fullscreen: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  volume: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  mute: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>'),
} as const;

export type IconName = keyof typeof ICONS;
