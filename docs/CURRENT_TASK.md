# 📋 Контракт текущей задачи (`CURRENT_TASK.md`): SkyCast (`v1.7.1`)

- **Каталог**: `D:\Antigravity\git\Weather`
- **Репозиторий / Ветка**: `thathouroff-create/Weather` @ `main`
- **Live URL**: `https://thathouroff-create.github.io/Weather/`
- **Уровень (`Tier`)**: `Tier M (Feature/Bugfix)` | **Профиль**: `PWA`
- **Попытка (`Attempt`)**: `2 / 2`

## 1. Дословная цель пользователя
> "Радар без осадков, подвинуть Поделиться к Избранному, порог гололедицы при +1, описание моделей, убрать прогноз по времени суток, компактный футер в 1 строку, версия в ярлыке"

## 2. Затрагиваемые файлы и Контракт API/DOM
- **Файлы**: `VERSION`, `sw.js`, `manifest.json`, `index.html`, `css/app.css`, `js/core.js`, `js/radar.js`, `js/app.js`, `CHANGELOG.md`, `ROADMAP.md`, `README.md`, `docs/SPEC.md`, `tests/weather.test.html`.
- **Новые/изменённые `#id` и API**: `#install-modal-ver`, `.radar-legend`, `.models-intro`, `.model-desc`, `.footer-line`; `SkyCast.Core`: `APP_VERSION = '1.7.1'`, удалён `buildDayParts` и `daily[].parts`, уточнён порог гололедицы `minH <= 0`, `normalizeModelConsensus` с `desc`; `SkyCast.Radar`: `MAX_RADAR_ZOOM = 7`, `needsDraw`, удаление битых тайлов из кэша.

## 3. Критерии приёмки (`Delta-AC`) и Non-Goals
| ID | Сценарий | Проверка |
| :--- | :--- | :--- |
| **AC-1** | Радар рисует осадки (фикс `preloadOnly`/`needsDraw`, удаление ошибок, `MAX_RADAR_ZOOM = 7` кроп на `z8..10`, `.radar-legend`) | `tests/*.test.html` + `js/radar.js` |
| **AC-2** | Равные отступы `Город ↔ ☆ ↔ Поделиться` в `.city-header` | `css/app.css` + PNG |
| **AC-3** | Гололедица (`buildWeatherBriefing`, `buildActivityInsights`) только при `minH <= 0` (не при `+0.5..+1°C`) | `tests/*.test.html` |
| **AC-4** | Русские описания `ECMWF / ICON / GFS` в `#models-panel` (`.models-intro`, `.model-desc`) | `tests/*.test.html` |
| **AC-5** | Убрана разбивка Ночь/Утро/День/Вечер; минималистичный `#day-breakdown` + `#export-ics-btn`; компактный 1-строчный футер `.footer-line` | `tests/*.test.html` + PNG |
| **AC-6** | Версия `1.7.1` в `manifest.json` (`description`) и `#install-modal-ver`; `verify_web.ps1 -Mode Full` -> `PASSED` (0 blockers/warnings) | `verify_web.ps1 -Mode Full` |
- **Non-Goals**: 0 CDN, 0 inline `style=` / `.style.*` / `innerHTML`, 0 сдвига оттенка `.main-card`.

## 4. Статусы шлюзов
| Шлюз | Вердикт | Заметки / Блокеры |
| :--- | :--- | :--- |
| `verify_web.ps1` (`.qa_artifacts/verify_report.json`) | `PASSED` | `VERIFY_WEB: PASSED` (0 blockers, 0 warnings, 202/202 tests, 135% zoom) |
| `web_sdet_breaker` (`tests/` + PNG осмотр) | `PASSED` | `SDET_GATE: PASSED` (202/202, 6 PNG проверены) |
| `web_auditor` (Read-Only Код + AppSec + UX) | `LGTM` | `AUDIT: LGTM` (AC-1..AC-6, AppSec, CSP, radar cooldown, math) |
| `deploy_github_tree.ps1` (Live SHA-256) | `PENDING` | — |
