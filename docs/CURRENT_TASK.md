# CURRENT_TASK — SkyCast `v1.10.0` (Cold Audit Fixes, Perf & Globe Sun Zoom UX)
- **Tier**: `M` (Multi-file logic/3D math/perf/SW hardening + Globe Sun UX)
- **Attempt**: `1 / 2`
- **Status**: `PASSED (AUDIT: LGTM, SDET_GATE: PASSED)`

## Scope
1. **Critical Fix `C-1` + `m-6` (`js/app.js`)**:
   - In `openAstroMap()`, read `utcOffsetSec` from `state.weather.city.utcOffsetSec` (not `state.weather.utcOffsetSec`), so `#astro-info-time` shows the city's TRUE local time (e.g. Moscow `14:00 UTC · 17:00`).
   - Read current `state.city` / `utcOffsetSec` inside `.then()` after `ensureAstroMapLoaded()` resolves to avoid stale-city race.
2. **Major Fixes `M-1`..`M-5` (`js/astro-map.js`)**:
   - `M-1`: Fix prograde (counterclockwise from ecliptic north) orbital direction in `renderSystemMode()` (`projectOrbit` `oz = -Math.sin(a) * rad`, matching heliocentric `sunE` vector and counterclockwise Moon `moonAng`).
   - `M-2`: Depth-sort Moon vs Earth in `renderSystemMode()` using `moonZ` (draw Moon *before* Earth when `moonZ < 0`, *after* Earth when `moonZ >= 0`).
   - `M-3`: Fix lunar orbit curve in `renderGlobeMode()` so it uses real great-circle math `atan(tan(inc) * cos(dLon))` with realistic inclination (`23.4°` / clamped peak >= `18.3°`) instead of collapsing flat to equator when `sublunar.latDeg === 0`.
   - `M-4` + `m-5`: Throttle `ResizeObserver` via `requestAnimationFrame` (`renderFrame(false)` + `scheduleSettleRender()`), disconnect in `close()`, re-observe in `open()`.
   - `M-5`: Declare all texture/offscreen fields (`moonTex`, `moonFailed`, `moonCanvas`, `moonCtx`, `moonSize`, `moonImgData`, `sunCanvas`, `sunCtx`, `sunSize`, `sunImgData`) explicitly in `state` and check `!state.moonTex && !state.moonFailed` in `ensureTexturesLoaded()`.
3. **Globe Sun UX (User Request, `js/astro-map.js`)**:
   - Remove the dashed ecliptic/Sun orbit ring in `Глобус` mode.
   - Push the distant Sun orb farther outside the Moon's orbit (`sunOrbitR = Math.max(r * 2.1, lunarOrbitR * 1.48)`).
   - Smoothly show the 3D Sun orb only when zoomed out (`state.zoom <= 0.95`, full opacity at `<= 0.78`); hide it completely when zoomed in close (`state.zoom > 0.95`), leaving only the yellow subsolar point on Earth's surface + natural terminator lighting.
4. **Optimizations & Minor Polish (`O-1`..`O-3`, `m-1`..`m-4`, `m-8`, `m-9`)**:
   - `O-1`: Cache `drawSunSphere3D` photosphere canvas output when `(d, rotX, rotY, isBehind)` unchanged (avoid ~9k trig/pow per frame during playback).
   - `O-2`: Skip redundant `textContent` DOM writes in `updateInfoBar()` when formatted text unchanged.
   - `O-3`: Disable `backdrop-filter: blur(8px)` on `@media (max-width: 640px)` full-screen modal (`css/astro-map.css`).
   - `m-1`: Zero-allocation scalar write in `proceduralLandColor()` instead of returning `[r, g, b]`.
   - `m-2`: Bilinear sampling on `state.moonTex` inside `drawMoonDisc3D()`.
   - `m-3`: Use `'#ffffff'` for light-theme `meta[name="theme-color"]` while `#astro-modal` is open.
   - `m-4`: Add `ArrowLeft`/`ArrowRight` ARIA tablist keyboard navigation on `.astro-mode-tabs`.
   - `m-8`: Remove dead `.astro-tool-label-text` CSS rule (`css/astro-map.css`).
   - `m-9`: Scope non-root navigation offline fallback in `sw.js` to `CACHE_NAME`.
5. **Version bump `1.9.9` → `1.10.0`**:
   - Update `VERSION`, `sw.js`, `index.html`, `js/core.js`, `manifest.json`, `README.md`, `CHANGELOG.md`, `ROADMAP.md`, `docs/SPEC.md`, `tests/weather.test.html`.

## Hard Invariants
- Strict CSP (`script-src 'self'`, `style-src 'self'`, `img-src 'self' data:`): 0 inline `style=`, 0 JS `.style.*`, 0 `innerHTML`.
- Keep `+` above `−`, vertical right rail aligned with `×` (`dx === 0`), borderless header/tabs, NASA 3D Earth/Moon/Sun textures, `rAF` stopped on `close()`.
