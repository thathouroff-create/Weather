# CURRENT_TASK — SkyCast v1.8.0 (Cleanup, Radar Removal, Dark Default, Compact Models)

- **Tier**: `M` (Multi-file removal, cache invalidation, CSP tightening, layout polish, version bump, docs)
- **Attempt**: `1 / 2`
- **Release**: `1.7.3` -> `1.8.0` (bump `VERSION`, `sw.js`, `index.html`, `js/core.js`, `manifest.json`, `README.md`, `CHANGELOG.md`, `ROADMAP.md`, `docs/SPEC.md`, `docs/ADR.md`)
- **Constraints**: Strict CSP (`style-src 'self'`), 0 inline `style=`, 0 JS `.style.*`, 0 `innerHTML`, 0 external runtime CDNs, preserve `--surface-card-main` (`560px`) and alpha `mask-image` on `.weather-bg`.

## 6 Confirmed Items & Exact Contract

1. **Fix stale cached Jan 16 (`js/storage.js`, `js/app.js`)**:
   - In `Storage.getCachedMonthly()`: treat cached data as invalid if any day has `tempMax === null && tempMin === null` (forces fresh fetch & ensemble backfill).
   - In `checkPostUpdateNotice()` (`js/app.js`): when `meta.seenVersion && meta.seenVersion !== Core.APP_VERSION`, call `localStorage.removeItem('skycast_v2_monthly')` (or add `Storage.clearMonthlyCache()` and call it) so upgrades immediately clear stale monthly caches.

2. **Remove `#day-breakdown` and `.ics` calendar export (Option A)**:
   - Remove `<div id="day-breakdown" ...>` from `index.html`.
   - Remove `renderDayBreakdown()`, `exportDayCalendar()`, and `day-breakdown` calls from `js/app.js`.
   - Remove `buildDayIcs()` / `escapeIcsText()` / `formatIcsDateCompact()` from `js/core.js` (and `Icons` `'calendar'` if unused).
   - Remove `.day-breakdown*` / `.day-ics-btn` CSS from `css/app.css`.
   - Remove related tests from `tests/weather.test.html`.

3. **Remove Precipitation Radar cleanly (keep `#models-toggle-btn` in its spot)**:
   - Delete `D:\Antigravity\git\Weather\js\radar.js`.
   - `index.html`: remove `#radar-open-btn` and `#radar-modal`. Keep `#models-toggle-btn` right after `#chart-mode-tabs` (`30 дней`) with clean balanced spacing from the segmented control and container edge. Tighten CSP: `img-src 'self' data:` (remove `tilecache.rainviewer.com`, `tile.openstreetmap.org`) and remove `https://api.rainviewer.com` from `connect-src`.
   - `js/app.js`: remove `radarLoadPromise`, `loadRadarScript()`, `openRadarModal()`, `closeRadarModal()`, and all `radar-modal` / `SkyCast.Radar` references in `syncBodyModalLock`, `trapModalTab`, swipe guard, and `theme-toggle`.
   - `css/app.css`: remove `.radar-modal*`, `.radar-canvas*`, `.radar-controls*`, `.radar-legend*`, `.radar-zoom*`, `.radar-status*`, `.radar-header-actions*`, `.radar-dot*` rules. Style `.models-toggle-btn` standalone (`min-height: 38px; border-radius: 999px; padding: 0.28rem 0.75rem; font-size: 0.78rem; font-weight: 700; gap: 0.35rem;`) with balanced gap inside `.chart-title-row`.
   - `sw.js`: remove `TILE_CACHE_NAME`, `MAX_TILE_ENTRIES`, `isTrimmingTiles`, `trimTileCache`, and OSM tile fetch handler. Keep `API_CACHE_NAME` and `CACHE_NAME` intact.
   - `tests/weather.test.html`: remove radar tests & references.

4. **Compact 3-column `.models-grid` on mobile (`css/app.css`, `js/app.js`)**:
   - Change `.models-grid` to `grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.35rem;` from mobile (`320px+`) so all 3 models (`ECMWF`, `ICON`, `GFS`) appear side-by-side without scrolling.
   - Keep `.model-card` compact (`padding: 0.45rem 0.4rem;`), concise `.model-desc` / `.model-temps` / `.model-precip`, clean word-wrapping at `320px @ 135%`.

5. **Dark theme strictly by default (`js/theme-init.js`, `js/storage.js`)**:
   - Remove `prefers-color-scheme: light` override in both `js/theme-init.js` and `js/storage.js` (`detectSystemTheme()` -> always return `'dark'` or default `'dark'`). User's explicit saved choice in `skycast_v2_set` is still honored.

6. **Equal visual gap for `#refresh-btn` (`css/app.css`)**:
   - Inside `.city-meta-row` (`gap: 0.45rem` = `7.2px`), adjust `.refresh-inline-btn` margin so the visual gap from `#city-meta` text to the `14px` refresh SVG matches the `~7px` gap between `.live-dot` and `#city-meta` (currently `40px` button has `13px` left pad + `-4px` margin = `16.2px`; changing `margin-left: -13px;` makes visual gap `7.2 - 13 + 13 = 7.2px`!). Keep `36–40px` touch target.

## Docs & Verification
- Update `README.md` (remove radar mentions, remove `.ics`/day-breakdown mentions, update CSP note, `v1.8.0` badge, updated test count), `CHANGELOG.md`, `ROADMAP.md`, `docs/SPEC.md`, `docs/ADR.md`.
- Run `verify_web.ps1 -ProjectDir "D:\Antigravity\git\Weather" -Mode Full`.
- Deploy via `deploy_github_tree.ps1 -LiveUrl "https://thathouroff-create.github.io/Weather/"`.
