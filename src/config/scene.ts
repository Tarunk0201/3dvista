// Renderer / camera / lighting configuration. The dev panel (?dev=1) edits this
// object live and can copy it to the clipboard as JSON.

export interface LightCfg {
  name: string;
  yaw: number; // degrees, reference convention (yaw 0 = front of the car)
  pitch: number; // degrees above the horizon
  day: number; // reference intensity units (multiplied by lightScale)
  night: number;
  shadow: boolean;
}

export const SCENE = {
  fov: 45, // vertical, degrees
  fovPortrait: 58, // used when the viewport is taller than wide (phones)
  near: 0.05,
  far: 100,
  minDistanceMg: 0.9, // reference units, scaled by k at runtime
  maxDistance: 8, // metres (reference allows 14; the screen-space backdrop looks wrong beyond ~8)
  damping: 0.07,
  rotateSpeed: 0.9,
  zoomSpeed: 0.6,
  exposure: 1.0,
  lightScale: 4,
  envDay: 0.5,
  envNight: 0.06,
  shadowOpacity: 0.38,
  contactShadowOpacity: 0.55,
  lights: [
    { name: 'key', yaw: 149, pitch: 47, day: 0.55, night: 0.01, shadow: true },
    { name: 'top', yaw: 180, pitch: 90, day: 0.31, night: 0.01, shadow: false },
    { name: 'frontFill', yaw: 18, pitch: 9.77, day: 0.2, night: 0.01, shadow: false },
    { name: 'sideFill', yaw: -69, pitch: 17.07, day: 0.13, night: 0.03, shadow: false },
    // no shadow: ShadowMaterial draws shadows regardless of light intensity, and this
    // low (9°) light would throw a huge shadow across the floor in day mode
    { name: 'accent', yaw: -140, pitch: 9, day: 0.01, night: 0.2, shadow: false },
  ] as LightCfg[],
};

export type SceneCfg = typeof SCENE;
