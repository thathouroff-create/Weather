# CURRENT_TASK — SkyCast `v1.12.2` (Zoomed Globe Performance: Viewport Culling + Fast Interactive Mode)
- **Tier**: `M` (Performance optimization in `js/astro-map.js` + `v1.12.2` version bump)
- **Attempt**: `1 / 2`
- **Status**: `BUILDER_READY`

## Scope
1. **Viewport Culling + Dirty-Rect `putImageData` in `js/astro-map.js`**:
   - In `renderGlobeMode()`, compute the normalized `[0..1]` visible sub-rectangle (`normRect`) of the Earth sphere (`cx - r, cy - r, r * 2, r * 2`) intersecting the visible canvas `[0, 0, w, h]`. Add a 2px safety margin, clamp to `[0, 1]`. If the sphere is completely off-screen, skip rendering.
   - Update `renderEarthSphere(radiusPx, basis, sunVec, isInteractive, useMini, normRect)`:
     - Compute `pxMin, pyMin, pxMax, pyMax` from `normRect` (default full `0..d-1` when omitted, e.g. `useMini` in `Система`).
     - Loop ONLY `py = pyMin..pyMax`, `px = pxMin..pxMax`.
     - Upload ONLY the visible dirty rect via `targetCtx.putImageData(img, 0, 0, pxMin, pyMin, pxMax - pxMin + 1, pyMax - pyMin + 1)`.
2. **Fast Interactive Mode (`isInteractive === true`)**:
   - In `renderEarthSphere()`, cap the interactive `sphereCanvas` buffer at **`560px`** (`scale = Math.max(0.5, dpr * 0.36)`, `d = Math.max(96, Math.min(isInteractive ? 560 : 1200, Math.round(radiusPx * 2 * scale)))`).
   - When `isInteractive === true`, use **nearest-neighbor** sampling for `dayTex` & `nightTex` (1 memory read instead of 4 bilinear reads → 4× fewer cache misses over the `4096×2048` buffers).
   - When settled (`isInteractive === false`), keep **bilinear sampling** + full **`1200px` HiDPI cap** so crispness is 100% preserved!
3. **Skip `nightTex` Sampling on Bright Day Side**:
   - Check the exact terminator blend formula (`nightMix` / `cosSun` threshold) in `renderEarthSphere()` before skipping — skip `nightTex` lookup ONLY where `nightMix === 0` (pure bright day, exact zero visual change!).
4. **Version Bump `1.12.1` → `1.12.2`** across `VERSION`, `sw.js`, `index.html`, `js/core.js`, `manifest.json`, `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `docs/SPEC.md`, `tests/weather.test.html`.

## Hard Invariants
- Zero visual regression when settled (identical sharp `4096×2048` + `1200px` HiDPI rendering on Europe/Africa zoom).
- Zero seams/artifacts at viewport edges when panning or zooming.
- Strict CSP (`0` inline `style=`, `0` `.style.*`, `0` `innerHTML`).
- All `225` tests passing, `0` blockers, `0` warnings.
