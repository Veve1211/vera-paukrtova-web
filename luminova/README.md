# LUMINOVA — The Birth of a New Light

A calm, luminous cosmos. You begin with a single light, awaken worlds from it,
and fuse worlds into new ones. No timers, no failure, no violence — only
discovery, music and light.

LUMINOVA is built as a **future premium mobile game** for a worldwide
audience. The web build is the first platform, not the only one.

## Run

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit tests (fusion rules, progression)
npm run build        # type-check + production build into dist/
npm run preview      # serve dist/ on http://localhost:4173
npm run test:smoke   # full playthrough in Chromium (needs `npm run preview`)
```

`?quality=low|medium|high` forces a graphics tier; `?debug` exposes a test hook.

## The first playable version

1. **Opening** — the camera glides low over a river of light flowing out of a
   spiral galaxy, between crystalline mountains, under a sky of distant worlds.
2. **Interactive universe** — the camera ascends to the First Light.
3. **Three origin worlds** — touch the light to awaken Aurelia (ringed gas
   giant), Thalassa (ocean world with glowing shores) and Nyxara (violet
   crystal world).
4. **Fusion** — drag one world onto another (or tap one, then the other).
   Three pairs give three new worlds; two newborn worlds together ignite the
   finale, **Luminova**, a second star. Unmatched pairs simply sing together.
5. **Birth of a world** — worlds spiral together, a burst of particles,
   shockwaves, a swell of music and the newborn world unfolding.
6. **Codex** — every world, rendered from its real shader, with hints for the
   ones still unknown.
7. **Sound** — a generative ambient score and a note for every world,
   synthesised live (no samples), with a sound toggle.
8. **Saving** — progress persists on the device.

## Architecture

```
src/
  game/       pure game rules (worlds, fusion recipes) — no rendering, unit-tested
  state/      zustand store: progression (persisted) + session events
  scene/      React Three Fiber world: sky, landscape, planets, light, effects
    shaders/  original GLSL (noise, planets, atmospheres, rings, glows)
  ui/         HTML overlay: intro, HUD, birth card, codex
  audio/      Web Audio generative engine
  platform/   device adapters: quality tiers, storage, haptics
  i18n/       strings; English is primary, new locales plug in here
```

Principles:

- **Rules are independent of rendering.** `game/` has no dependency on Three.js
  or React, so the same logic can drive a native client or a server later.
- **Mobile first.** Touch-first input (drag or tap-tap), portrait layouts,
  safe-area insets, tilt parallax, haptics, and quality tiers that scale effects
  (not features) to the device.
- **Platform adapters.** Storage and haptics go through `platform/`, so a
  native shell can swap in its own key-value store, cloud save and haptics
  without touching game code.
- **Expensive work done once.** The sky is rendered once into an HDR cubemap;
  everything else is a handful of draw calls.
- **Original assets only.** All visuals are procedural shaders written for
  LUMINOVA; all sound is synthesised. Fonts are under the SIL Open Font License
  (Cormorant Garamond, Manrope).

## Path to iOS and Android

The build is static and uses relative paths, so it can be wrapped in a native
shell (Capacitor) to ship to the App Store and Google Play from the same code:
the adapters in `platform/` map to native storage and haptics, and quality
tiers keep older phones smooth. If later versions need more GPU headroom, the
rules in `game/` and the art direction carry over to a native engine.

## Deploy (Railway)

`railway.json` builds with `npm ci && npm run build` and serves `dist/` with
`npm start` on `$PORT`. Any static host works as well.

## Roadmap

| Phase | Goal |
| ----- | ---- |
| 1 | Breathtaking visual prototype ✅ (this version) |
| 2 | Original core mechanic, deepened: constellations, hidden dimensions, rare objects |
| 3 | Playtesting with real players |
| 4 | iOS and Android builds |
| 5 | Building a community before launch |
| 6 | Pitching for App Store editorial featuring (a category feature is the realistic first goal) |
| 7 | International launch (localisation) |
| 8 | Regular content updates |

LUMINOVA is designed to be calming and to support focus and creativity. It is
not a medical or therapeutic product and makes no clinical claims.
