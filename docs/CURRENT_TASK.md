# 📋 Контракт текущей задачи (`CURRENT_TASK.md`): SkyCast (`v1.6.3`)

- **Каталог**: `D:\Antigravity\git\Weather`
- **Репозиторий / Ветка**: `thathouroff-create/Weather` @ `main`
- **Live URL**: `https://thathouroff-create.github.io/Weather/`
- **Уровень (`Tier`)**: `Tier S (Hotfix)` | **Профиль**: `PWA`
- **Попытка (`Attempt`)**: `1 / 2`

## 1. Дословная цель пользователя
> "А почему оттенок страницы немного меняется при открытой детальной информации по воздуху и при закрытой? Можем добавить исправление и научить скил ответственный за прошлое изменение и за текущее научить отслеживать такие моменты в коде?"

## 2. Затрагиваемые файлы и Контракт API/DOM
- **Проект**: `css/app.css`, `VERSION`, `sw.js`, `index.html`, `js/core.js`, `tests/weather.test.html`, `CHANGELOG.md`, `ROADMAP.md`, `README.md`, `docs/SPEC.md`, `docs/CURRENT_TASK.md`.
- **Скиллы**: `D:\Antigravity\.agents\skills\ultra-web-designer\SKILL.md`, `D:\Antigravity\.agents\skills\web\web-verification\SKILL.md`.
- **Изменение**: Привязка градиента `--surface-card-main` на `.main-card` к фиксированной точке `560px` вместо `100%`, чтобы раскрытие `#aqi-details` не сдвигало оттенок верхней части карточки; обновление версии до `1.6.3`.

## 3. Критерии приёмки (`Delta-AC`) и Non-Goals
| ID | Сценарий | Проверка |
| :--- | :--- | :--- |
| **AC-1** | `#main-card` использует градиент с `560px` стопом (`--surface-card-main`) вместо `100%`, оттенок не меняется при раскрытии AQI | `tests/weather.test.html` + `verify_web.ps1` |
| **AC-2** | Паритет `1.6.3` во всех ресурсах/доках и обновлённые инварианты в `ultra-web-designer` и `web-verification` | `verify_web.ps1 -Mode Full` |

## 4. Статусы шлюзов
| Шлюз | Вердикт | Заметки / Блокеры |
| :--- | :--- | :--- |
| `verify_web.ps1` (`.qa_artifacts/verify_report.json`) | `PASSED` | `VERIFY_WEB: PASSED` (0 blockers, 0 warnings, 177/177 tests, dark & light) |
| `deploy_github_tree.ps1` (Live SHA-256) | `PENDING` | — |
