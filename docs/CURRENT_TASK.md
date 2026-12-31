# 📋 Контракт текущей задачи (`CURRENT_TASK.md`): SkyCast (`v1.7.0`)

- **Каталог**: `D:\Antigravity\git\Weather`
- **Репозиторий / Ветка**: `thathouroff-create/Weather` @ `main`
- **Live URL**: `https://thathouroff-create.github.io/Weather/`
- **Уровень (`Tier`)**: `Tier M (Feature/Bugfix)` | **Профиль**: `PWA`
- **Попытка (`Attempt`)**: `2 / 2`

## 1. Дословная цель пользователя
> "Выполни 6 качественных улучшений (фич и архитектурных решений) для развития SkyCast (v1.7.0+) которые ты предлагал. И давай слово опасно из описания частиц воздуха впишем в одну строку с предыдущими пояснениями"

## 2. Затрагиваемые файлы и Контракт API/DOM
- **Файлы**: `VERSION`, `sw.js`, `index.html`, `css/app.css`, `js/core.js`, `js/icons.js`, `js/storage.js`, `js/api.js`, `js/radar.js`, `js/app.js`, `CHANGELOG.md`, `ROADMAP.md`, `README.md`, `docs/SPEC.md`, `docs/ADR.md`, `tests/weather.test.html`.
- **Новые `#id`**: `#alerts-btn`, `#share-btn`, `#activity-strip`, `#aqi-trend-wrap`, `#aqi-trend-canvas`, `#pollen-section`, `#models-toggle-btn`, `#models-panel`, `#export-ics-btn`, `#radar-center-btn`.
- **Публичные API**:
  - `SkyCast.Core`: `APP_VERSION = '1.7.0'`, `normalizeModelConsensus(raw)`, `buildActivityInsights(weather, aqi)`, `buildCityDeepLinkHash(city)`, `parseCityDeepLinkHash(hash)`, `detectCriticalAlerts(weather, aqi)`, `buildDayIcs(city, day, outfitAdvice)`, `normalizeAqi` (`pollen`, `hourlyTrend`).
  - `SkyCast.Api`: `fetchModelConsensus(lat, lon, opts)`, расширенный `fetchAqi` (`pollen` + `hourly`).
  - `SkyCast.Radar`: `tileToLatLon(x, y, z)`, pan/drag, pinch/wheel zoom (`4..10`), `#radar-center-btn`.
  - `SkyCast.Storage`: `alertsEnabled`, `lastAlertSig`/`lastAlertAt`, `isValidCachedAqi` с `pollen`/`hourlyTrend`.

## 3. Критерии приёмки (`Delta-AC`) и Non-Goals
| ID | Сценарий | Проверка |
| :--- | :--- | :--- |
| **AC-1** | `.aqi-scale-legend` в 1 строку (`Хорошо`..`Опасно` без переноса на `320px–375px+`) | `tests/*.test.html` + PNG |
| **AC-2** | Интерактивный pan/drag + pinch/wheel радар (`z4..10`, `#radar-center-btn`) + офлайн кэш OSM `skycast-tiles-v1` (48) | `tests/*.test.html` + `sw.js` |
| **AC-3** | Консенсус моделей `ECMWF / ICON / GFS` (`#models-toggle-btn`, `#models-panel`, `AbortController`) | `tests/*.test.html` + код |
| **AC-4** | Почасовые советы активностей `#activity-strip` (Прогулка / Дорога / Метео) | `tests/*.test.html` |
| **AC-5** | График AQI 24ч (`#aqi-trend-canvas`) + радар пыльцы (`#pollen-section`) | `tests/*.test.html` |
| **AC-6** | Web Share PNG-открытка (`#share-btn`) + deep-link `#city=lat,lon,name` | `tests/*.test.html` |
| **AC-7** | Локальные оповещения (`#alerts-btn`, 6ч дедуп) + `.ics` экспорт (`#export-ics-btn`), `1.7.0` и доки/320px 1-row header | `verify_web.ps1 -Mode Full` |
- **Non-Goals**: 0 CDN, 0 inline `style=` / `.style.*` / `innerHTML`, 0 сдвига оттенка `.main-card`.

## 4. Статусы шлюзов
| Шлюз | Вердикт | Заметки / Блокеры |
| :--- | :--- | :--- |
| `verify_web.ps1` (`.qa_artifacts/verify_report.json`) | `PASSED` | `VERIFY_WEB: PASSED` (0 blockers, 0 warnings, 191/191 tests, 135% zoom) |
| `web_sdet_breaker` (`tests/` + PNG осмотр) | `PASSED` | `SDET_GATE: PASSED` (191/191, 6 PNG проверены) |
| `web_auditor` (Read-Only Код + AppSec + UX) | `LGTM` | `AUDIT: LGTM` (AC-1..AC-7, AppSec, CSP, SW, math) |
| `deploy_github_tree.ps1` (Live SHA-256) | `PENDING` | — |
