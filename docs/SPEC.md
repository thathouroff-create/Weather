# SkyCast Weather PWA — Спецификация (`v1.7.3`)

## 1. Цель
Полнофункциональное, автономное, доступное (WCAG 2.1 AA) и безопасное (Strict CSP) прогрессивное веб-приложение прогноза погоды без внешних JS/CSS CDN, ключей API и сторонних прокси.

## 2. Не-цели (Non-Goals)
- Тяжёлые сторонние картографические фреймворки (Leaflet/MapLibre) с внешними CDN-скриптами.
- Поддержка OpenWeatherMap с захардкоженным клиентским API-ключом.
- Серверный бэкенд или хранение персональных данных пользователей.

## 3. Критерии приёмки (Acceptance Criteria)
- **AC-1 (Модульная архитектура)**: Код разбит на `css/app.css` и классические IIFE-модули `js/theme-init.js` (pre-CSS тема без FOUC), `js/core.js`, `js/icons.js`, `js/storage.js`, `js/api.js`, `js/chart.js`, `js/app.js` и ленивый `js/radar.js` без ES `import`/`export`.
- **AC-2 (Строгий CSP и XSS-безопасность)**: `<meta http-equiv="Content-Security-Policy">` без `'unsafe-inline'`, `referrer="no-referrer"`, 0 inline `<script>`/`<style>`/`style=`/`on*=`, динамический DOM строится без сырого `innerHTML`, все внешние ссылки имеют `rel="noopener noreferrer"` и проверку протокола, а `fetchJson` использует `credentials: 'omit'`.
- **AC-3 (Точный почасовой прогноз и скраббер Солнца)**: 12/24 будущих часа с текущего часа выбранного города, интерактивный 24ч график температуры/осадков и скраббер 3D-сферы Солнца (`Прогноз HH:MM` + кнопка сброса `#solar-live-reset`) без 359°-оборачивания дуги в сумерках.
- **AC-4 (Прогноз на 6 и 30 дней + вчерашняя дельта)**: Поддержка `past_days=1` (`yesterdayTempDelta`, круглосуточный 3ч тренд давления), 6-дневный и 30-дневный (16д Open-Meteo + 14д ансамбль GFS) прогнозы с офлайн-кэшем `skycast_v2_monthly` (TTL 12 ч).
- **AC-5 (Полный справочник WMO, брифинг и совет по одежде)**: Корректные описания, иконки и атмосферные эффекты, точная детекция гололедицы `crossesZero`, сравнение со вчерашним днём и практический совет `#briefing-outfit`.
- **AC-6 (Умная геолокация и защита от гонок)**: Кнопка `📍` не отменяет текущий город до ответа GPS и индицирует поиск (`isLocating`); перед внешним обратным геокодингом (BigDataCloud → Photon → Nominatim) проверяется локальный кэш/избранное (`<= 4 км`), а фолбэк (`<= 35 км`) и сохранение имени не оставляют сырых координат; все запросы защищены `AbortController` и `requestId`.
- **AC-7 (Честный AQI, тренд, пыльца и синхронизация состояния)**: Поддержка `european_aqi = 0`, однострочная легенда `.aqi-scale-legend` (`Хорошо`..`Опасно`), цветовые пороги для всех 6 загрязнителей, 12ч тренд `#aqi-trend-canvas`, сезонная пыльца `#pollen-section`, сброс AQI при `null`, синхронизация избранного (Haversine `<= 5.5 км`).
- **AC-8 (Интерактивный радар осадков и часовые пояса)**: Ленивый модуль `js/radar.js` отображает динамическую OSM-карту (pan/drag, pinch/wheel zoom `4–10`, `#radar-center-btn`, офлайн-кэш `skycast-tiles-v1` до 48 тайлов) и анимацию осадков RainViewer в `#radar-modal` (`MAX_RADAR_ZOOM = 7` с кропом на `z8..10`, `.radar-legend`); метрическая система (`°C`, `м/с`, `мм рт.ст.`, `км`).
- **AC-13 (Консенсус моделей, активности, открытка, оповещения и `.ics`)**: Сравнение `ECMWF / ICON / GFS` (`#models-toggle-btn`, `#models-panel` с `.models-intro` и `.model-desc`), 3 совета активностей (`#activity-strip`), PNG-открытка `#share-btn` + deep-link `#city=lat,lon,name`, опциональные оповещения `#alerts-btn` (6ч дедуп), компактный `#day-breakdown` и экспорт `.ics` (`#export-ics-btn`).
- **AC-9 (Надёжный офлайн и хранилище)**: `localStorage` защищён полной валидацией схем (`isValidCachedWeather`, `isValidCachedAqi`), TTL 24 ч / 12 ч, автоэвикцией при `QuotaExceededError`; SW (`skycast-static-1.7.3`) использует постоянный `skycast-api-v1` (до 40 записей) и `skycast-tiles-v1` (до 48 тайлов OSM), проверяет версию `SkyCast v1.7.3` перед записью `./index.html` и не вызывает двойной перезагрузки при первом визите (`hadController`).
- **AC-10 (Установка ярлыка PWA и обновления)**: Кнопка `#install-btn` (`#install-modal`), `#update-banner` (`SKIP_WAITING`, `{ updateViaCache: 'none' }`), проверка обновлений `checkSwUpdate()` и тихий авто-рефреш >15 мин при возврате на вкладку.
- **AC-11 (Доступность и адаптивность WCAG 2.1 AA)**: Разрешён зум, контраст `>= 4.5:1`, `Focus Trap` для модальных окон, тап-таргеты `>= 38–44px`, `env(safe-area-inset-*)` (включая `>= 640px` и модалки), `90dvh`/`42dvh`, 0 горизонтального скролла от `320px` при `135%` масштабе шрифта, `prefers-reduced-motion`.
- **AC-12 (Тесты, документация и гигиена)**: `tests/weather.test.html` покрывает бизнес-логику, хранение, радар, безопасность и UI-контракт; `.github/workflows/ci.yml` и `sync-icons.yml` (`optipng`, least-privilege permissions) проверяют целостность; все шлюзы `WEB_TEAMWORK.md` проходят с `exit 0`.
