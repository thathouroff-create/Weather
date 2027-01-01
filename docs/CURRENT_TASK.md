# CURRENT_TASK — SkyCast v1.7.2 (User Feedback Fixes)

- **Tier**: `M` (Multi-file UI/UX, logic, CSS animation, forecast edge-case, docs)
- **Attempt**: `1 / 2`
- **Release**: `1.7.1` -> `1.7.2` (bump `VERSION`, `sw.js`, `index.html`, `js/core.js`, `manifest.json`, `README.md`, `CHANGELOG.md`, `ROADMAP.md`, `docs/SPEC.md`)
- **Constraints**: Strict CSP (`style-src 'self'`), 0 inline `style=`, 0 JS `.style.*`, 0 `innerHTML`, 0 external runtime CDNs, preserve `--surface-card-main` (`560px`) and alpha `mask-image` on `.weather-bg`.

## 8 User Feedback Items & Exact Contract

1. **AQI button expandability (`#aqi-toggle`, `#aqi-chevron`)**:
   - Make `.mini-card-btn` unmistakably expandable: place a visible pill/hint (`Детали` / `Скрыть` via `.aqi-expand-hint` or CSS `::after` + slightly bolder chevron in flex `space-between` label row) so users immediately see it opens details. Keep clean at `320px @ 135%`.
2. **Compact first card above the fold (`.main-card`, `@media (max-width: 639px)`)**:
   - Tighten mobile vertical spacing in `.container`, `.header`, `.main-card`, `.city-name`, `.weather-desc`, `.hero-temp-row`, `.solar-arc-slot` (`136x86px` on mobile), `.astro-meta`, and `.weather-briefing` so the full hero card including `#weather-briefing` recommendations fits comfortably on a single phone screen without cropping. Keep all touch targets `>= 36px` (`40px` for icon buttons).
3. **Symmetric icon spacing in `.city-header` (`#city-name`, `#favorite-btn`, `#share-btn`)**:
   - Fix visual glyph gap imbalance: `.favorite-btn` (`40x40`, 20px star -> 10px pad) and `.share-btn` (`40x40`, 18px share -> 11px pad). Adjust margins (e.g. `.favorite-btn { margin-left: -2px; }` and `.share-btn { margin-left: -13px; }`) so `city -> star` visual gap equals `star -> share` visual gap while keeping clickable areas intact.
4. **First-launch geolocation (`js/app.js` `DOMContentLoaded`)**:
   - When there is no `#geo`, no `#city=...` deep-link, and no `settings.lastCity`, call `requestGeolocation(true)` instead of `loadCityWeather(DEFAULT_CITY)` (falls back to Moscow if denied/unavailable/timeout).
5. **Eliminate double install toast (`js/app.js` `triggerInstall` & `appinstalled`)**:
   - Remove the duplicate `showToast('Ярлык SkyCast добавляется на рабочий стол.')` in `triggerInstall()` when `choice.outcome === 'accepted'` so only the single `appinstalled` toast fires (`SkyCast установлен! Ярлык добавлен на рабочий стол.`).
6. **Seamless weather animations (`css/app.css`)**:
   - Fix `snowDrift` horizontal snap: `.fx-snow` has `background-size: 200px 200px`, so remove mismatched `40px` X jump — use `translate3d(0, 200px, 0)` (with `inset: -200px 0 0 0`).
   - Smooth `dropFall` and `flakeFloat` keyframes with opacity fade-in (`0% { opacity: 0 }`, `20% { opacity: 0.95 }`, `80% { opacity: 0.85 }`, `100% { opacity: 0 }`) so hero icon drops/flakes never visibly pop on cycle reset.
7. **Missing forecast dates in 30-day view (`js/core.js` `normalizeExtendedForecast`)**:
   - Fix `СБ, 16 ЯНВ` showing `—° / —°` at the 16-day deterministic -> 30-day ensemble boundary: in `detRaw` loop, skip creating an empty day when BOTH `tMax === null && tMin === null`; in `ensRaw` loop, backfill missing `tempMax`/`tempMin`/`tempAvg`/`weatherCode`/`precipProb`/`precipSum`/`windMax` for any date where `byDate[eDate]` is missing OR has null temps.
8. **Clear model consensus copy & calculation (`js/core.js` `normalizeModelConsensus`, `js/app.js` `renderModelsPanel`, `css/app.css`)**:
   - Badge shows **selected day's** confidence & spread (`Высокая точность · Δ 0.7°` / `Средняя точность · Δ ...` / `Низкая точность · Δ ...`).
   - Add a clear secondary line (`.models-overall`) explaining the 6-day average: `За 6 дней: средний разброс Δ 2.1° (разница макс. температур между ECMWF, ICON и GFS).`
   - Improve `.models-intro` to explain what weather models are and why to tap dates above to compare accuracy.

## Verification & Readme
- Add unit tests in `tests/weather.test.html` covering: (a) `normalizeExtendedForecast` backfilling null det16 day from ensemble, (b) `triggerInstall` single-toast behavior (source/contract assertion), (c) `DOMContentLoaded` geolocation-first contract, (d) `models-overall` & per-day consensus badge wording, (e) `snowDrift` seamless tile period (`translate3d(0, 200px, 0)`).
- Update `README.md` (badges `v1.7.2`, test count, feature notes) plus `CHANGELOG.md`, `ROADMAP.md`, `docs/SPEC.md`.
- Run `verify_web.ps1 -ProjectDir "D:\Antigravity\git\Weather" -Mode Full`.
- Deploy via `deploy_github_tree.ps1 -LiveUrl "https://thathouroff-create.github.io/Weather/"`.
