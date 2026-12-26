# 🗺 Дорожная карта: SkyCast (Weather PWA)

- **Актуальная версия**: `v1.2.0`
- **Live-демо**: https://thathouroff-create.github.io/Weather/
- **Репозиторий**: https://github.com/thathouroff-create/Weather

## ✅ Milestone 1 — `v1.1.0` (Hardening & PWA Compliance)
- [x] Добавлен `<meta http-equiv="Content-Security-Policy">` и удалён `index.html.bak`.
- [x] Исправлен `sw.js` (удалены несуществующие пути из `STATIC_ASSETS`, добавлена network-first навигация).
- [x] Оптимизированы иконки `icon-192.png`, `icon-512.png`, добавлен `icon-maskable.svg`.
- [x] Добавлены `VERSION`, `CHANGELOG.md` и стартовый `tests/weather.test.html`.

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

## ⏳ Milestone 3 — `v1.3.0` (Расширенные погодные возможности)
- [ ] Интерактивная погодная карта осадков (RainViewer / тайлы без API-ключей) с опциональным ленивым подключением.
- [ ] Уведомления о неблагоприятной погоде (сильный ветер, ливень, заморозки) внутри приложения.
- [ ] Почасовой график температуры и вероятности осадков (переключатель «5 дней / 24 часа»).
- [ ] Сравнение нескольких избранных городов на одном компактном экране.
