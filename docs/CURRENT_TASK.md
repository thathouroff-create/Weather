# 📋 Контракт текущей задачи (`CURRENT_TASK.md`): SkyCast (`v1.6.0`)

- **Каталог**: `D:\Antigravity\git\Weather`
- **Репозиторий / Ветка**: `thathouroff-create/Weather` @ `main`
- **Live URL**: `https://thathouroff-create.github.io/Weather/`
- **Уровень (`Tier`)**: `Tier M (Feature / Bugfix)` | **Профиль**: `PWA`
- **Попытка (`Attempt`)**: `1 / 2`

## 1. Дословная цель пользователя
> "Давай применяем все улучшения. Используй web teamwork"

## 2. Затрагиваемые файлы и Контракт API/DOM
- **Файлы**: `VERSION`, `sw.js`, `index.html`, `manifest.json`, `.gitignore`, `.github/workflows/sync-icons.yml`, `css/app.css`, `js/core.js`, `js/icons.js`, `js/storage.js`, `js/api.js`, `js/chart.js`, `js/radar.js`, `js/app.js`, `CHANGELOG.md`, `ROADMAP.md`, `README.md`, `docs/SPEC.md`, `docs/ADR.md`, `tests/weather.test.html`.
- **Новые `#id`**: `#briefing-outfit`, `#solar-live-reset`, `#radar-open-btn`, `#radar-modal`, `#radar-modal-close`, `#radar-modal-ok`, `#radar-canvas`, `#radar-play-btn`, `#radar-slider`, `#radar-time-label`, `#radar-zoom-in`, `#radar-zoom-out`, `#radar-status`.
- **Публичные API**:
  - `SkyCast.Core`: `APP_VERSION = '1.6.0'`, `FALLBACK_LOCATION_NAME = 'Моё местоположение'`, `buildOutfitAdvice(weather, aqi)`, `normalizeOpenMeteo` (`past_days=1` -> `current.yesterdayTempDelta`, `pressureTrend` 24/7).
  - `SkyCast.Storage`: `KEYS.MONTHLY = 'skycast_v2_monthly'`, `cacheMonthly(key, data)`, `getCachedMonthly(key)`, `isValidCachedWeather` (bounds + elements), Haversine `citiesMatch` (`<= 5.5 km`).
  - `SkyCast.Api`: `fetchWeather` (`past_days=1`), `fetchJson` (`credentials: 'omit'`).
  - `SkyCast.Icons`: `createSolarArc` (fix 359° twilight wrap), lazy `<linearGradient>`, remove `createSolarOrbit`.
  - `SkyCast.Radar` (`js/radar.js`, lazy): `open(city, isDark)`, `close()`, `setTheme(isDark)`, `latLonToTile(lat, lon, zoom)`.

## 3. Критерии приёмки (`Delta-AC`) и Non-Goals
| ID | Сценарий | Проверка |
| :--- | :--- | :--- |
| **AC-1** | SW: нет релоада при `hadController=false`; `{ updateViaCache: 'none' }`; тихий авто-рефреш >15 мин | `tests/*.test.html` + код |
| **AC-2** | 3D Солнце: нет 359° дуги на рассвете/закате; 24ч time-scrubber + `#solar-live-reset` | `tests/*.test.html` + CDP |
| **AC-3** | `past_days=1`: вчерашняя дельта, ночной тренд давления, точный `crossesZero`, совет `#briefing-outfit` | `tests/*.test.html` |
| **AC-4** | Safe-area в landscape (`>=640px`), `90dvh`/`42dvh`, фокус чипов, тапы 40–44px, `#main-card` в `390×720` | `verify_web.ps1 -Mode Full` |
| **AC-5** | Офлайн 30д (`cacheMonthly`), ленивый радар (`#radar-modal`, OSM+RainViewer), `no-referrer`, тема без перерендера DOM, доки `v1.6.0` | `verify_web.ps1` + PNG осмотр |
- **Non-Goals**: 0 внешних CDN, 0 inline `style=`/`innerHTML`, 0 регрессий на `320px–1440px` @ `135%`.

## 4. Статусы шлюзов
| Шлюз | Вердикт | Заметки |
| :--- | :--- | :--- |
| `verify_web.ps1` (`.qa_artifacts/verify_report.json`) | `PASSED` | `VERIFY_WEB: PASSED` (0 blockers, 158/158 tests, 135% zoom) |
| `web_sdet_breaker` (`tests/` + PNG осмотр) | `PASSED` | `SDET_GATE: PASSED` (158/158, 5 PNG проверены) |
| `web_auditor` (Read-Only Код + AppSec + UX) | `LGTM` | `AUDIT: LGTM` (AC-1..AC-5, AppSec, CSP, SW, math) |
| `deploy_github_tree.ps1` (Live SHA-256) | `IN_PROGRESS` | `main` -> `thathouroff-create.github.io/Weather/` |
