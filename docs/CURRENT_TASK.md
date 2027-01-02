# CURRENT_TASK — SkyCast `v1.11.0` (Final Astro Polish, Dead Code Cleanup & Full Doc Sync)
- **Tier**: `M` (Multi-file JS perf/3D polish, CI parity check, full README/ROADMAP/SPEC/ADR/card sync)
- **Attempt**: `1 / 2`
- **Status**: `PASSED (AUDIT: LGTM, SDET_GATE: PASSED)`

## Scope
1. **4 Major Fixes in `js/astro-map.js`**:
   - `M-1`: Clamp `sunOrbitR` to `Math.min(sunOrbitR, Math.min(w, h) * 0.45)` when projecting the Sun orb in `renderGlobeMode()` so it never clips off the `375px` mobile canvas edge.
   - `M-2`: Compute a tidal-lock `moonBasis` in `renderSystemMode()` from the Earth→Moon vector in camera space and pass it to `drawMoonDisc3D()` so `moon.jpg` stays tidally locked to Earth in `Система` too.
   - `M-3`: Precompute unit-sphere grid curves (`drawGridOverlay`) once into module-level `Float32Array`s (zero per-frame arrays/objects during drag/play).
   - `M-4`: Add `state.moonCacheKey` caching in `drawMoonDisc3D()` (keyed on `d`, quantized `lx/ly/lz`, `moonBasis`, `Boolean(mD)`), skipping redundant pixel synthesis when unchanged.
2. **Minor Cleanup (`js/astro-map.js`, `index.html`, `.github/workflows/ci.yml`)**:
   - `m-1`: Simplify `makeToolBtn(id, title, iconSpec)` (remove dead `label`/`extraClass` & `.astro-tool-label-text`).
   - `m-2`: Remove unused `state.targetZoom` field and tween block in `tick()`.
   - `m-3`: Remove unused `simMs` parameter from `renderGlobeMode()` and `renderSystemMode()`.
   - `m-5`: Update `<meta name="description">`, `og:description` in `index.html` and `description` in `manifest.json` to mention the interactive Astro Map (`Глобус` / `Система`).
   - `m-6`: Add `css/astro-map.css` integrity check and `manifest.json` version parity check inside `.github/workflows/ci.yml`.
3. **Full Documentation Sync (`D-1`..`D-7`)**:
   - `README.md`: update badges/table/tree to **`v1.11.0`** and **`218`** tests, replace stale `1.8.3` references, add `css/astro-map.css`, `js/astro-math.js`, `js/astro-map.js`, `assets/astro/{earth-day,earth-night,moon}.jpg`, and NASA Blue/Black Marble + LRO Moon credits.
   - `ROADMAP.md`: add `v1.9.3–v1.11.0` summary and order milestones newest-first.
   - `docs/SPEC.md`: update to `v1.11.0`, `skycast-static-1.11.0`, add lazy Astro modules to `AC-1` and `moon.jpg` to `AC-14`.
   - `docs/ADR.md`: mark `ADR-007` (`js/radar.js`) as `Заменено ADR-011`, add note to `ADR-010`, and add **`ADR-012`** (decoupled lazy-loaded Astro Map with NASA Blue/Black Marble + LRO Moon textures & 3D Lambert spheres).
   - `CHANGELOG.md`: add `[1.11.0]` entry.
4. **Version bump `1.10.1` → `1.11.0`** across `VERSION`, `sw.js`, `index.html`, `js/core.js`, `manifest.json`, `README.md`, `ROADMAP.md`, `docs/SPEC.md`, `tests/weather.test.html`.

## Hard Invariants
- Strict CSP (`script-src 'self'`, `style-src 'self'`, `img-src 'self' data:`): 0 inline `style=`, 0 JS `.style.*`, 0 `innerHTML`.
- All `218` tests passing, `0` blockers, `0` warnings.
