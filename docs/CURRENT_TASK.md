# 📋 Контракт текущей задачи (`CURRENT_TASK.md`): SkyCast (`v1.6.1`)

- **Каталог**: `D:\Antigravity\git\Weather`
- **Репозиторий / Ветка**: `thathouroff-create/Weather` @ `main`
- **Live URL**: `https://thathouroff-create.github.io/Weather/`
- **Уровень (`Tier`)**: `Tier M (Feature/Bugfix)` | **Профиль**: `PWA`
- **Попытка (`Attempt`)**: `2 / 2`

## 1. Дословная цель пользователя
> "Да давай применим все корректировки. Используй web teamwork"

## 2. Затрагиваемые файлы и Контракт API/DOM
- **Файлы**: `VERSION`, `sw.js`, `index.html`, `manifest.json`, `icons/apple-touch-icon.png`, `css/app.css`, `js/theme-init.js`, `js/core.js`, `js/icons.js`, `js/storage.js`, `js/api.js`, `js/chart.js`, `js/radar.js`, `js/app.js`, `.github/workflows/ci.yml`, `.github/workflows/sync-icons.yml`, `CHANGELOG.md`, `ROADMAP.md`, `README.md`, `docs/SPEC.md`, `docs/ADR.md`, `tests/weather.test.html`.
- **Публичные сигнатуры / `#id` / `data-*`**:
  - `SkyCast.Core`: `APP_VERSION = '1.6.1'`, `isFiniteNum(v)`, `prefersReducedMotion()`, `normalizeOpenMeteo` (`current.recentPrecipMm`), `buildWeatherBriefing` (dry zero-cross fix), `buildDayParts` (`isDay` majority vote), `normalizeAqi` (`CO` в `мг/м³`, `normMax: 7`; `getPollutantAssessment('co', ugM3)` в `мкг/м³`), `normalizeExtendedForecast` (`detDaysCount`, wet `modeWmo`), `getMoonPhase(iso, utcOffsetSec)`.
  - `SkyCast.Storage`: `isValidCachedAqi(aqi)`, `upgradeCoordinateFavorite` (вкл. `"Moscow"` → `"Москва"`).
  - `SkyCast.Radar`: `ALLOWED_RADAR_HOSTS` + `/^\/v2\/radar\/[A-Za-z0-9_\/-]+$/`, split LRU `baseTileCache` (64) / `radarTileCache` (240) + next-frame preload, dynamic `minOx..maxOx`/`minOy..maxOy`.
  - `SkyCast.Chart`: pointer drag-scrubbing (`pointerdown`/`pointermove`/`pointerup`/`pointercancel`).
  - `js/theme-init.js`: pre-CSS `<head>` bootstrap темы и `meta[name="theme-color"]`.

## 3. Критерии приёмки (`Delta-AC`) и Non-Goals
| ID | Сценарий | Проверка |
| :--- | :--- | :--- |
| **AC-1** | `VERSION=1.6.1`, `?v=1.6.1` (CSS/JS/lazy `radar.js`), `API_CACHE_NAME='skycast-api-v1'`, `sw.js` `CACHE_NAME` match + HTML version guard, `js/theme-init.js` (0 FOUC), opaque `apple-touch-icon.png` (180×180), `manifest.json` | `verify_web.ps1` + `tests/*.test.html` |
| **AC-2** | Сухой переход 0° не даёт гололедицу; `updateSolarLive` по дате; `buildDayParts` majority `is_day`; `CO` в `мг/м³`; точный `detDaysCount`/`modeWmo`/`getMoonPhase` | `tests/*.test.html` |
| **AC-3** | `pendingCity`/`pendingQuery` в `retryCurrent()`/`online`; `isLocating` на `#geo-btn` + cleanup `#forecast-source-note`; `favLastFetchedAt` после успеха; `24ч` не сбрасывает `30д` | `tests/*.test.html` + код |
| **AC-4** | `isValidCachedAqi` от битого `localStorage`; валидация `host`/`frame.path` в `radar.js`; локальный `<= 4 км` до внешнего геокодера; `maxlength="80"` | `tests/*.test.html` + код |
| **AC-5** | GPU `transform: translate3d` для `.fx-rain`/`.fx-snow` + `is-tab-hidden`; split cache + dynamic bounds в `radar.js`; `lastSolarSig`; `preconnect` AQI; drag `#tempChart`; `320px@135%` 1-row header + grid `.mini-cards`; tap `>=36px`; rounded `:focus-visible`; `scrollIntoView` + `is-compact-vp`; `body.modal-open` | `verify_web.ps1 -Mode Full` + PNG |
| **AC-6** | Изоляция `localStorage` в тестах; CI `?v=` + headless Chrome; `sync-icons.yml`; актуальные `README`/`CHANGELOG`/`ROADMAP`/`SPEC`/`ADR` | `ci.yml` + `verify_web.ps1` |
- **Non-Goals**: 0 внешних CDN, 0 inline `style=`/`innerHTML`, 0 `el.style.*` мутаций.

## 4. Статусы шлюзов
| Шлюз | Вердикт | Заметки / Блокеры |
| :--- | :--- | :--- |
| `verify_web.ps1` (`.qa_artifacts/verify_report.json`) | `PASSED` | `VERIFY_WEB: PASSED` (0 blockers, 0 warnings, 175/175 tests, 135% zoom) |
| `web_sdet_breaker` (`tests/` + PNG осмотр) | `PASSED` | `SDET_GATE: PASSED` (175/175, 6 PNG проверены) |
| `web_auditor` (Read-Only Код + AppSec + UX) | `LGTM` | `AUDIT: LGTM` (AC-1..AC-6, AppSec, CSP, SW, math) |
| `deploy_github_tree.ps1` (Live SHA-256) | `PENDING` | — |
