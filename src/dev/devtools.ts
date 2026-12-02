// Authoring tools (spec §6.3). Enable with ?dev=1 or Shift+D.
//  - Click the car: logs the hit point / normal / nearest bone and copies a hotspot JSON snippet.
//  - P: logs the current camera as a preset (world units + reference units) and copies it.
//  - lil-gui: lights, environment, exposure, shadows, FOV, damping. "Copy config" copies SCENE as JSON.

import * as THREE from 'three';
import GUI from 'lil-gui';
import type { App } from '../app';
import { SCENE } from '../config/scene';
import { toMg } from '../config/presets';

export function installDevTools(app: App): void {
  const { stage, car, rig } = app;
  const copy = (txt: string) => navigator.clipboard?.writeText(txt).catch(() => {});

  // --------------------------------------------------------------- click-to-log
  const ray = new THREE.Raycaster();
  (ray as any).firstHitOnly = true;
  let downAt = { x: 0, y: 0 };
  const el = stage.renderer.domElement;
  el.addEventListener('pointerdown', (e) => (downAt = { x: e.clientX, y: e.clientY }));
  el.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 4 || !car.occluder) return;
    const r = el.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, stage.camera);
    const hit = ray.intersectObject(car.occluder, false)[0];
    if (!hit) return;
    const n = hit.face?.normal.clone() ?? new THREE.Vector3(0, 1, 0);
    let bone = '';
    let best = Infinity;
    car.model.traverse((o) => {
      if (!(o as THREE.Bone).isBone || !/^bone/.test(o.name)) return;
      const d = o.getWorldPosition(new THREE.Vector3()).distanceTo(hit.point);
      if (d < best) {
        best = d;
        bone = o.name;
      }
    });
    const r3 = (v: THREE.Vector3) => v.toArray().map((x) => +x.toFixed(3));
    const snippet = { position: r3(hit.point), normal: r3(n), nearestBone: bone };
    console.log('[dev] hit', snippet);
    marker.position.copy(hit.point);
    marker.visible = true;
    void copy(JSON.stringify(snippet));
  });
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.02), new THREE.MeshBasicMaterial({ color: 0xff0066 }));
  marker.visible = false;
  stage.scene.add(marker);

  // ------------------------------------------------------------- preset capture
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'p' && e.key !== 'P') return;
    const s = rig.current();
    const out = {
      world: { target: s.target.toArray().map((x) => +x.toFixed(4)), yaw: s.yaw, pitch: s.pitch, dist: s.dist },
      reference: toMg(s, car.landmarks.k),
    };
    console.log('[dev] preset', out);
    void copy(JSON.stringify(out.reference));
  });

  // ------------------------------------------------------------------ helpers
  const helpers = new THREE.Group();
  helpers.add(new THREE.AxesHelper(1));
  helpers.add(new THREE.Box3Helper(new THREE.Box3().setFromObject(car.model), 0x00aaff));
  helpers.add(new THREE.GridHelper(10, 20, 0x888888, 0xcccccc));
  helpers.visible = false;
  stage.scene.add(helpers);

  // ---------------------------------------------------------------------- GUI
  const gui = new GUI({ title: 'Dev' });
  const r = stage.renderer;
  const misc = {
    helpers: false,
    fov: SCENE.fov,
    exposure: SCENE.exposure,
    env: stage.env.intensity,
    shadow: SCENE.shadowOpacity,
    contact: SCENE.contactShadowOpacity,
    copyConfig: () => {
      SCENE.lights.forEach((l, i) => {
        l.yaw = stage.lightState[i].yaw;
        l.pitch = stage.lightState[i].pitch;
      });
      void copy(JSON.stringify(SCENE, null, 2));
      console.log('[dev] SCENE copied', SCENE);
    },
    hotspots: () => console.table(app.hotspots.dump()),
  };
  gui.add(misc, 'helpers').onChange((v: boolean) => (helpers.visible = v));
  gui.add(misc, 'fov', 25, 75, 1).onChange((v: number) => {
    SCENE.fov = v;
    stage.camera.fov = v;
    stage.camera.updateProjectionMatrix();
  });
  gui.add(misc, 'exposure', 0.3, 2, 0.01).onChange((v: number) => {
    SCENE.exposure = v;
    r.toneMappingExposure = v;
  });
  gui.add(misc, 'env', 0, 2, 0.01).name('env intensity').onChange((v: number) => (stage.env.intensity = v));
  gui.add(SCENE, 'lightScale', 0.5, 10, 0.1);
  gui.add(misc, 'shadow', 0, 1, 0.01).onChange(() => stage.setShadowOpacity(misc.shadow, misc.contact));
  gui.add(misc, 'contact', 0, 1, 0.01).onChange(() => stage.setShadowOpacity(misc.shadow, misc.contact));
  gui.add(stage.controls, 'dampingFactor', 0.01, 0.3, 0.005);
  gui.add(stage.controls, 'rotateSpeed', 0.1, 3, 0.05);
  const lf = gui.addFolder('Lights (reference units)');
  stage.lightState.forEach((l, i) => {
    const f = lf.addFolder(SCENE.lights[i].name);
    f.add(l, 'intensity', 0, 1.5, 0.01).listen();
    f.add(l, 'yaw', -180, 180, 1).listen();
    f.add(l, 'pitch', 0, 90, 1).listen();
    f.close();
  });
  gui.add(misc, 'hotspots').name('Log hotspot positions');
  gui.add(misc, 'copyConfig').name('Copy config JSON');
  console.info('[dev] tools on: click the car to log points, press P to log the camera preset');
}
