# 📋 Контракт текущей задачи (`CURRENT_TASK.md`): SkyCast (`v1.6.2`)

- **Каталог**: `D:\Antigravity\git\Weather`
- **Репозиторий / Ветка**: `thathouroff-create/Weather` @ `main`
- **Live URL**: `https://thathouroff-create.github.io/Weather/`
- **Уровень (`Tier`)**: `Tier S (Hotfix)` | **Профиль**: `PWA`
- **Попытка (`Attempt`)**: `1 / 2`

## 1. Дословная цель пользователя
> "При открытии детальной оценки воздуха видна полоска за окном советов по погоде. Можно ее как то убрать, не сломав при этом интерфейс"

## 2. Затрагиваемые файлы и Контракт API/DOM
- **Файлы**: `css/app.css`, `VERSION`, `sw.js`, `index.html`, `js/core.js`, `tests/weather.test.html`, `CHANGELOG.md`, `ROADMAP.md`, `README.md`, `docs/SPEC.md`, `docs/CURRENT_TASK.md`.
- **Изменение**: Удаление `--card-fade` и `.weather-bg::after`, добавление `mask-image` / `-webkit-mask-image` (`linear-gradient(to bottom, #000 0%, #000 62%, transparent 100%)`) на `.weather-bg`; обновление `APP_VERSION` и `?v=1.6.2`.

## 3. Критерии приёмки (`Delta-AC`) и Non-Goals
| ID | Сценарий | Проверка |
| :--- | :--- | :--- |
| **AC-1** | При раскрытом `#aqi-details` за `#weather-briefing` отсутствует горизонтальный стык `.weather-bg` (`::after` `content === 'none'`, `mask-image` активен) | `tests/weather.test.html` + PNG |
| **AC-2** | Паритет `1.6.2` в `VERSION`, `sw.js`, `index.html`, `js/core.js`, документации; `verify_web.ps1 -Mode Full` -> `PASSED` (0 blockers, 0 warnings) | `verify_web.ps1` |
- **Non-Goals**: 0 изменений логики/JS-архитектуры, 0 регрессий анимации дождя/снега и светлой/тёмной тем.

## 4. Статусы шлюзов
| Шлюз | Вердикт | Заметки / Блокеры |
| :--- | :--- | :--- |
| `verify_web.ps1` (`.qa_artifacts/verify_report.json`) | `PASSED` | `VERIFY_WEB: PASSED` (0 blockers, 0 warnings, 176/176 tests, dark & light) |
| `deploy_github_tree.ps1` (Live SHA-256) | `PENDING` | — |
