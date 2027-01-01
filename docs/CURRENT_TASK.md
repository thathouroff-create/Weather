# CURRENT_TASK — SkyCast v1.7.3 (Mobile Above-the-Fold & AQI Visibility)

- **Tier**: `M` (Layout restructure in `index.html` + `css/app.css`, version bump, docs, tests)
- **Attempt**: `1 / 2`
- **Release**: `1.7.2` -> `1.7.3` (bump `VERSION`, `sw.js`, `index.html`, `js/core.js`, `manifest.json`, `README.md`, `CHANGELOG.md`, `ROADMAP.md`, `docs/SPEC.md`)
- **Constraints**: Strict CSP (`style-src 'self'`), 0 inline `style=`, 0 JS `.style.*`, 0 `innerHTML`, 0 external runtime CDNs, preserve `--surface-card-main` (`560px`) and alpha `mask-image` on `.weather-bg`. Do NOT shrink the Earth/Solar sphere (`.solar-arc-slot`) on mobile — keep it full-size (`>= 140x100px` on `>= 360px` phones).

## Goals & Exact Contract

1. **Move `#aqi-details` directly above `#weather-briefing` (`index.html`)**:
   - Place `<div id="aqi-details" ...>` right after `.main-card-layout` and BEFORE `<div id="weather-briefing" ...>`.
   - Reason: tapping `#aqi-toggle` (`Детали`) immediately opens the AQI breakdown in view instead of off-screen below `#weather-briefing`.
   - Desktop keeps full-width 3-column `.aqi-grid` unchanged.

2. **Side-by-side weather icon/temp & full-size Earth/Solar sphere on mobile (`index.html`, `css/app.css`)**:
   - Wrap `.hero-temp-row` and `#solar-arc-slot` inside `<div class="hero-visual-row">`.
   - On desktop/tablet (`>= 640px`): `.hero-visual-row` is `display: flex; flex-direction: column; align-items: center;` (identical to existing layout).
   - On mobile (`< 640px`): `.hero-visual-row` is `display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;` with `.hero-temp-row` on the left (icon + temperature side-by-side on `>= 360px`, compact stack on `< 360px` if needed) and `#solar-arc-slot` on the right at **full readable size**: `width: 148px; height: 104px;` on `360px–639px` (larger than v1.7.2's `136×86px`!) and `width: 126px; height: 90px;` on `< 360px` so nothing overflows at `320px @ 135%`.
   - Saves `~95–110px` of vertical height while keeping the Earth sphere prominent and unshrunk.

3. **Compact `#weather-briefing` & `.activity-strip` on mobile (`css/app.css`)**:
   - Under `@media (max-width: 639px)`:
     - `.weather-briefing { margin-top: 0.45rem; padding: 0.45rem 0.65rem; }`
     - `.briefing-chips { margin-top: 0.3rem; gap: 0.25rem 0.3rem; }`
     - `.briefing-chip { padding: 0.14rem 0.45rem; font-size: 0.7rem; }`
     - `.briefing-outfit { margin-top: 0.25rem; font-size: 0.73rem; line-height: 1.24; }`
     - `.activity-strip { gap: 0.28rem; margin-top: 0.35rem; }`
     - `.activity-pill { padding: 0.28rem 0.5rem; gap: 0.12rem 0.35rem; font-size: 0.72rem; line-height: 1.22; }`
   - Keeps readability high while fitting the entire `.main-card` including all 3 activity pills above the fold on phone screens (`375×812` and typical Android viewports).

4. **Cosmetic polish from v1.7.2 audit/SDET**:
   - Hide `.sunrise-sunset .sep` under `@media (max-width: 360px)` so no dangling `|` appears when `Закат` wraps on `320px @ 135%`.
   - Update `CHANGELOG.md` note on v1.7.2 `.favorite-btn` / `.share-btn` to match the shipped `36×36px` + `margin-left: 9px` / `0` CSS.

## Verification
- Add unit/contract assertions in `tests/weather.test.html` checking:
  - `#aqi-details` appears BEFORE `#weather-briefing` in DOM order.
  - `.hero-visual-row` wraps `.hero-temp-row` and `#solar-arc-slot`.
- Update `README.md` (`v1.7.3` + test count), `CHANGELOG.md`, `ROADMAP.md`, `docs/SPEC.md`, `VERSION`, `sw.js`, `manifest.json`, `index.html`, `js/core.js`.
- Run `verify_web.ps1 -ProjectDir "D:\Antigravity\git\Weather" -Mode Full` and verify all 6 PNGs visually.
- Deploy via `deploy_github_tree.ps1 -LiveUrl "https://thathouroff-create.github.io/Weather/"`.
