# CURRENT_TASK — SkyCast `v1.12.1` (Crisp HiDPI Earth Globe + 4096×2048 NASA Textures)
- **Tier**: `M` (Astro Map HiDPI DPR fix, 4K NASA texture upgrade, SW/version bump)
- **Attempt**: `1 / 2`
- **Status**: `BUILDER_READY`

## Scope
1. **Already Updated Assets on Disk**:
   - `assets/astro/earth-day.jpg` (`4096×2048`, `q=76`, `770.1 KB`)
   - `assets/astro/earth-night.jpg` (`4096×2048`, `q=74`, `437.8 KB`)
2. **HiDPI `dpr` Fix in `js/astro-map.js`**:
   - In `renderEarthSphere(radiusPx, basis, sunVec, isInteractive, useMini)`:
     - Currently: `var scale = isInteractive ? 0.62 : 1.0;` (ignores `state.dpr`, causing 2.5–3× upscale blur on Retina/AMOLED phones even at normal zoom!).
     - Fix: `var dpr = Math.min(state.dpr || 1, 2); var scale = isInteractive ? Math.max(0.62, dpr * 0.45) : dpr;`
     - Raise settled `sphereCanvas` cap from `900` → **`1200`** so deep zoom on Europe/Africa stays crisp on Retina phones & desktop: `d = Math.max(96, Math.min(1200, Math.round(radiusPx * 2 * scale)));`
     - Update the nearby comment (`2048×1024` → `4096×2048`).
3. **Cache-busting & Version Bump `1.12.0` → `1.12.1`**:
   - Bump `1.12.0` → `1.12.1` across `VERSION`, `sw.js`, `index.html`, `js/core.js`, `manifest.json`, `README.md` (including `2048×1024` → `4096×2048`), `ROADMAP.md`, `CHANGELOG.md`, `docs/SPEC.md`, `tests/weather.test.html`.
   - Ensure `sw.js` bumps `CACHE_NAME` to `skycast-static-1.12.1` so users receive the new `4096×2048` textures immediately (and check if `DAY_TEX_URL` / `NIGHT_TEX_URL` should match `sw.js` exact URL — keep them matching so SW precache hits cleanly!).

## Hard Invariants
- Strict CSP: 0 inline `style=`, 0 JS `.style.*`, 0 `innerHTML`.
- All `225+` tests passing, `0` blockers, `0` warnings.
- Existing weather animations, dark-theme default, and Astro Map UX preserved.
