# Jalpa Viewer

An interactive 3D car showroom built with Vite, TypeScript and Three.js. It rebuilds the layout and behaviour described in `../REPLICA_SPEC.md` around the Lamborghini Jalpa 1988 GLB.

## Run it

```bash
npm install
npm run optimize-model   # only needed once: 65 MB source GLB -> public/models/jalpa.glb (~11.5 MB)
npm run dev              # http://localhost:5173
npm run build            # static site in dist/ (relative paths, host anywhere)
```

URL options:

| Option                                               | Effect                             |
| ---------------------------------------------------- | ---------------------------------- |
| `?skipintro=1`                                       | Go straight to the showroom        |
| `?dev=1` (or **Shift+D**)                            | Authoring tools (see below)        |
| `#view=interior&paint=2&interior=1&wheels=1&night=1` | Deep link, applied after the intro |

## What's implemented (spec section in brackets)

- Loader, then "CLICK TO START" gate, which unlocks audio (§4.1–4.2, §7.1)
- ~23 s cinematic intro:
  - grille, wheel, mirror and front cuts with black fades
  - accent light sweep, text overlays and flashes
  - pop-up lamps and engine start, then a 4 s glide to the Overview
  - "Skip intro" at any time; skipped automatically for reduced-motion users (§7.2)
- Studio backdrop that does not rotate with the camera: wall and floor, a giant section word with a floor reflection, and a night radial (§5.7)
- Orbit with inertia, horizon clamp, zoom limits, no pan and no auto-rotate. Presets fly in 1 s with cubic easing along the shortest yaw path (§5.2–5.4)
- Left nav with 6 views. Right column with paint, interior and wheels panels, plus doors, targa roof and lights toggles (§4.6–4.8)
- 7 hotspots that follow the animated parts (doors, pop-up lamps, roof) and hide when the car is in front of them (§6)
- Specs panel with 2 pages; Night mode; Clean view; Reset (§4.9–4.10, §7.6–7.8)
- Right-click menu with fullscreen and mute; WebXR VR button (§4.11, §4.13)
- Separate mobile skin: views and customize rows, round buttons, full-width swatch card, specs table, landscape layout (§4.14)

## Where to change things

| What                                                           | File                                                                                                                              |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Title, colour names, specs, description, intro text, logo text | `src/config/content.ts`                                                                                                           |
| Paint, interior and wheel options (hex, metalness, roughness)  | `src/config/content.ts` (`PAINTS`, `INTERIORS`, `WHEELS`)                                                                         |
| Camera presets and intro shots                                 | `src/config/presets.ts`                                                                                                           |
| Lights, exposure, shadows, FOV, damping                        | `src/config/scene.ts`                                                                                                             |
| Hotspot list and placement                                     | `src/three/hotspots.ts`                                                                                                           |
| Theme: colours, fonts, spacing (CSS variables at the top)      | `src/ui/styles.css`                                                                                                               |
| Music and sound effects                                        | Drop MP3s into `public/audio/`: `music.mp3` for background music, plus the effect names listed at the top of `src/audio/sound.ts` |

### Dev tools (`?dev=1`)

- **Click the car:** logs the point, surface normal and nearest bone, and copies them as JSON.
- **Press P:** logs the current camera as a preset in reference units, ready to paste into `presets.ts`.
- **lil-gui panel:** adjusts the lights, environment, exposure, shadows and FOV. "Copy config JSON" copies the current settings.

### Screenshots

With `npm run dev` running:

```bash
node scripts/shoot.mjs shots desktop   # or: mobile | intro
```

## Notes about this model

- The body colour is stored in **vertex colours**, not a texture. A new paint switches them off; the first swatch restores the original red.
- The optimiser merged left and right parts into single skinned meshes, so meshes are found by node name in `src/three/car.ts`.
- There is no window animation. The reference's "Windows" button drives the **targa roof** instead. The roof also opens automatically for the top-down interior-colour view.
- The clip names don't match the parts. `hood_*` is the front bonnet, `storage_*` is the engine cover and `trunk_*` is the rear luggage lid. They are mapped in `GROUP_CLIPS` in `src/three/car.ts`.
- Opening the engine cover flies the camera into the engine bay and shows the engine card. Edit its text in `ENGINE` in `content.ts`.
- Opening TRUNK view also opens the rear lid.

## Placeholders to replace before publishing

All placeholder content is your own or synthesised; nothing is copied from the reference site:

- Text in `content.ts`: "Tarun", intro lines, specs and description
- The "YS" monogram in `ui.ts`
- The synthesised sound effects

Check the GLB's licence on its Sketchfab page and credit the author if it requires attribution.

## UI theme

The interface uses a restrained **editorial dark** theme of its own, not the reference's look:

- Monochrome type and hairlines
- Inter with IBM Plex Mono for data
- The car's paint as the only colour
- A numbered text menu and a labelled customize list
- Round swatches and a specs table with tabs
- A top-right icon toolbar with night, clean view, reset, sound, fullscreen and VR

The features and 3D behaviour still follow the spec.

## Intentional deviations from the reference

| Change                                                                | Why                                                                         |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Specs panel has a soft backdrop                                       | Keeps the text readable over the car (§12.16)                               |
| Wider FOV on portrait screens; the mobile overview is pulled back 25% | The Jalpa is longer than the MG, and the reference framing cropped too much |
| Lamp glow uses additive sprites instead of bloom                      | Bloom would break the transparent canvas over the CSS backdrop              |
| VR button is dimmed when WebXR isn't available                        | The spec suggested hiding it                                                |
