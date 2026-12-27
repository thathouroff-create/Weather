# 🗺 Дорожная карта: SkyCast (Weather PWA)

- **Актуальная версия**: `v1.3.1`
- **Live-демо**: https://thathouroff-create.github.io/Weather/
- **Репозиторий**: https://github.com/thathouroff-create/Weather

## ✅ Milestone 3.1 — `v1.3.1` (Удаление горизонтального шва `.weather-bg` на мобильных)
- [x] Ограничены по высоте градиенты `.fx-aurora`, `.fx-clouds`, `.fx-glow`, `.fx-fog`, `.fx-lightning` и добавлено мягкое затухание `.fx-rain`/`.fx-snow` — при раскрытии AQI на мобильных нет стыка на `480px`.
- [x] Добавлен регрессионный тест в `tests/weather.test.html`.

## ✅ Milestone 1 — `v1.1.0` (Hardening & PWA Compliance)
- [x] Добавлен `<meta http-equiv="Content-Security-Policy">` и удалён `index.html.bak`.
- [x] Исправлен `sw.js` (удалены несуществующие пути из `STATIC_ASSETS`, добавлена network-first навигация).
- [x] Оптимизированы иконки `icon-192.png`, `icon-512.png`, добавлен `icon-maskable.svg`.
- [x] Добавлены `VERSION`, `CHANGELOG.md` и стартовый `tests/weather.test.html`.

## ✅ Milestone 3.0 — `v1.3.0` (Полный аудит, надёжность, Light Theme, векторный UI и CI)
- [x] Защита кэша `index.html` в `sw.js` (строго для корневого маршрута), безопасный HTML-фолбэк и `maskable` PNG в `STATIC_ASSETS`.
- [x] `{ force: true }` обход `memCache`, округление координат до 3 знаков (~110 м), русские ошибки сети/Captive Portal и автоповтор на `online`.
- [x] Единая защита от гонок (`weatherReqId` + `AbortController`) в `searchAndLoad`/`requestGeolocation` и сброс `aqiAnim`.
- [x] Валидация схемы `isValidCachedWeather()`, автоэвикция при `QuotaExceededError`, очистка legacy-ключей и `prefers-color-scheme`.
- [x] Сохранение `null` (без фейковых `0°C`), синхронизация слота «Сейчас», дробный рендер графика и `innerPadX`.
- [x] Высококонтрастная Светлая тема, векторные SVG-иконки UI, кнопка ручного обновления, `theme-color`, сетка 12×1 на десктопе, ровные шкалы AQI и метки «Сегодня» / «Завтра».
- [x] `Focus Trap` + возврат фокуса в `#install-modal` и эталонный ARIA 1.2 Combobox (`aria-activedescendant`).
- [x] Растровые `icon-maskable-192.png` / `icon-maskable-512.png`, pinned `actions/checkout` SHA и новый `.github/workflows/ci.yml`.
- [x] Расширение автотестов (`110+` проверок в `tests/weather.test.html`).

## ✅ Milestone 2.6 — `v1.2.6` (Сброс кэша Service Worker и усиленный `cache: 'reload'`)
- [x] Поднятие `APP_VERSION` до `1.2.6` для принудительного удаления `skycast-static-1.2.5`.
- [x] Предзагрузка `STATIC_ASSETS` через `new Request(url, { cache: 'reload' })` в `sw.js`.

## ✅ Milestone 2.5 — `v1.2.5` (Прерываемая WAAPI-анимация AQI и ноль мерцаний при спам-кликах)
- [x] `scrollbar-gutter: stable` на `html`, защита `ResizeObserver` (`lastWidth`/`lastHeight`) в `js/chart.js` и `user-select: none` на `button`.
- [x] Прерываемая анимация высоты через Web Animations API (`details.animate(...)`) вместо `grid-template-rows`.
- [x] Ограничение SVG-анимаций только на `#main-icon-slot .wx-svg` и удаление `mask-image` с `.weather-bg`.
- [x] Регрессионный тест быстрого 4-кратного переключения `#aqi-toggle`.

## ✅ Milestone 2.4 — `v1.2.4` (Плавная анимация AQI без мерцаний и скачков)
- [x] Перенос `margin-top: 1rem` на `.aqi-panel`, замена `opacity` на `visibility` и плавный `cubic-bezier(0.22, 1, 0.36, 1)`.
- [x] Фиксированный фон `body::before`, изоляция `.weather-bg` (`height: 480px`, `contain: strict`, нижняя маска) и GPU-пульсация `.live-dot::after`.
- [x] Регрессионный тест на отсутствие скачка `marginTop` при открытии/закрытии AQI.

## ✅ Milestone 2.3 — `v1.2.3` (Полноширинный AQI, компактная шапка без °F и прогноз на 6 дней)
- [x] Полноширинное раскрытие `#aqi-details` (сетка 3×2 на десктопе) без тёмной полосы справа; фоновые слои расширены (`inset: -14%`).
- [x] Удалены Фаренгейты и переключатель единиц; GPS встроен справа в строку поиска; тема перенесена в правый верхний угол; верхние отступы уменьшены.
- [x] Прогноз и график переведены на 6 дней (симметричная сетка 2×3 / 3×2 / 6×1).

## ✅ Milestone 2.2 — `v1.2.2` (Полировка графики, фокусов и ноль мерцаний)
- [x] Плавное скольжение направляющей линии на графике (`js/chart.js`) без мерцания площади и ложных срабатываний на движение мыши.
- [x] Скруглённые состояния фокуса (`box-shadow` вместо квадратного `outline`) и `-webkit-tap-highlight-color: transparent` на всех карточках и кнопках.
- [x] Устранение GPU-мерцаний при раскрытии AQI (`align-items: start`, `contain: paint`, градиентное стекло вместо тяжёлого `backdrop-filter`).

## ✅ Milestone 2.1 — `v1.2.1` (Визуальная динамика, интерактивный график и расшифровка AQI)
- [x] Температурная аура `data-temp-band`, дрейфующие облака `.fx-clouds`, живая точка `.live-dot` и градиентные анимированные SVG-иконки.
- [x] Понятная легенда двух линий графика («Днём (макс.)» / «Ночью (мин.)»), стабильная вертикальная линия выбранного дня, выбор кликом/тапом/клавиатурой, плашка `#chart-readout` и синхронизация с карточками на 5 дней.
- [x] Общая рекомендация `#aqi-advice`, легенда шкалы и расшифровка всех 6 компонентов воздуха (русское название, бейдж статуса, ориентир нормы, 5-сегментная шкала и пояснение).

## ✅ Milestone 2 — `v1.2.0` (Модуляризация, строгий CSP, UX и установка ярлыка)
- [x] Разбиение монолита на `css/app.css` и классические модули `js/core.js`, `js/icons.js`, `js/storage.js`, `js/api.js`, `js/chart.js`, `js/app.js`.
- [x] Переход на безключевой **Open-Meteo + Nominatim**, удаление утекшего API-ключа OWM и внешних CDN.
- [x] Строгий CSP без `'unsafe-inline'`, 0 `style=` и 0 динамических `innerHTML`.
- [x] Собственный HiDPI `<canvas>` график на 5 дней и локальные анимированные SVG-иконки.
- [x] Исправление багов: почасовые с текущего часа, 5 уникальных дней на графике, полный WMO-словарь, реальная видимость/УФ/осадки, умная геолокация и защита от гонок, честный AQI и офлайн-баннер.
- [x] Установка ярлыка PWA на рабочий стол (`beforeinstallprompt` + `#install-modal`) и уведомления об обновлениях (`#update-banner` + post-update тост с предложением установки).
- [x] Доступность WCAG 2.1 AA, `env(safe-area-inset-*)`, адаптация `320px–1440px` при `135%` шрифте.
- [x] Расширенный набор unit/black-box тестов (35+ проверок), `README.md`, `docs/SPEC.md`, `docs/ADR.md`, `.gitignore`, `.github/workflows/sync-icons.yml`.
- [x] Очистка устаревших файлов в GitHub-репозитории.

## ⏳ Milestone 4 — `v1.4.0` (Расширенные погодные возможности)
- [ ] Интерактивная погодная карта осадков (RainViewer / тайлы без API-ключей) с опциональным ленивым подключением.
- [ ] Уведомления о неблагоприятной погоде (сильный ветер, ливень, заморозки) внутри приложения.
- [ ] Почасовой график температуры и вероятности осадков (переключатель «6 дней / 24 часа»).
- [ ] Сравнение нескольких избранных городов на одном компактном экране.