# CURRENT_TASK — SkyCast `v1.9.0` (Astro Map + Briefing Fix)
- **Tier**: `M` (Multi-file feature + bugfix, new lazy-loaded Canvas modules, SW assets, CSP safe)
- **Attempt**: `2 / 2`
- **Status**: `PASSED (AUDIT: LGTM, SDET_GATE: PASSED)`

## Scope
1. **Decoupled Interactive Astronomical Map** (lazy-loaded on first click of `#solar-arc-slot`):
   - `js/astro-math.js` (`window.SkyCast.AstroMath`): `getSubsolarPoint(utcMs)`, `getSublunarPoint(utcMs)`, `getSunEarthOrbitState(utcMs)`, `sunIlluminationCos(latDeg, lonDeg, subLatDeg, subLonDeg)`.
   - `js/astro-map.js` (`window.SkyCast.AstroMap`): `open(ctx)`, `close()`, `isOpen()`, `setMode('globe'|'system')`, `setTimeOffsetMin(min)`.
   - `css/astro-map.css`: all styles for `#astro-modal` and controls (zero inline `style=`, zero JS `.style.*`).
   - Textures already on disk: `assets/astro/earth-day.jpg` (78.8 KB) & `assets/astro/earth-night.jpg` (34.5 KB), 1024×512 equirectangular NASA Blue/Black Marble.
   - `index.html`: change `#solar-arc-slot` to `<button type="button" id="solar-arc-slot" class="solar-arc-slot solar-arc-btn" aria-haspopup="dialog" aria-label="Открыть интерактивную астрономическую карту Земли, Солнца и Луны" title="Открыть астрономическую карту">`.
   - `css/app.css`: add ONLY `.solar-arc-btn` (`:hover`, `:active`, `:focus-visible`, subtle expand cue, preserving exact `148×104px` mobile / `126×90px` `<360px` sphere size).
   - `js/app.js`: minimal lazy-loader bridge `ensureAstroMapLoaded()` + click handler on `#solar-arc-slot` calling `SkyCast.AstroMap.open(...)` (~40 lines max).
2. **`buildWeatherBriefing` bugfix** (`js/core.js`):
   - Sync `wetSlot` with `cur.weatherCode` (for `i === 0`) and `h.weatherCode` (`Core_isSnowCode` / `Core_isLiquidPrecipCode`) so light snow/rain currently falling immediately reports `Сейчас снег` / `Идёт снег — одевайтесь теплее.` instead of skipping to `20:00`.
3. **SW & Version bump (`1.8.3` → `1.9.0`)**:
   - Bump `VERSION`, `sw.js`, `index.html` (`?v=1.9.0`), `js/core.js`, `manifest.json`, `README.md`, `CHANGELOG.md`, `ROADMAP.md`, `docs/SPEC.md`, `tests/weather.test.html`.
   - Add `./css/astro-map.css?v=1.9.0`, `./js/astro-math.js?v=1.9.0`, `./js/astro-map.js?v=1.9.0`, `./assets/astro/earth-day.jpg`, `./assets/astro/earth-night.jpg` to `STATIC_ASSETS` in `sw.js`.

## Contract IDs (for `web_sdet_breaker`)
- Trigger: `#solar-arc-slot` (button, `aria-haspopup="dialog"`)
- Modal: `#astro-modal`, `#astro-modal-close`, `#astro-canvas`
- Mode tabs: `#astro-mode-globe`, `#astro-mode-system`
- Zoom/focus/grid: `#astro-zoom-in`, `#astro-zoom-out`, `#astro-focus-city`, `#astro-focus-sun`, `#astro-focus-night`, `#astro-grid-toggle`
- Time controls: `#astro-time-slider` (`-1440..1440`), `#astro-play-btn`, `#astro-time-reset`
- Info bar: `#astro-info-subsolar`, `#astro-info-time`, `#astro-info-moon`, `#astro-info-season`

## Hard Invariants
- Strict CSP (`script-src 'self'`, `style-src 'self'`, `img-src 'self' data:`): 0 inline `style=`, 0 JS `.style.*`, 0 `innerHTML`, 0 external CDN.
- `rAF` runs ONLY while `#astro-modal` is open and animating/dragging; 0% background CPU when closed.
- Respect `prefers-reduced-motion`; `touch-action: none` strictly on `#astro-canvas`.
- Focus Trap + `Escape` + backdrop close + restore focus to `#solar-arc-slot`.
- Preserve existing `--surface-card-main` (`560px`), dark-theme default, and full mobile sphere size.
- Attribution: NASA Blue Marble / Black Marble note inside `#astro-modal` footer.
