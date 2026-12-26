# Architecture Decision Records (ADR) — SkyCast Weather PWA

## ADR-001: Переход на безключевой Open-Meteo + Nominatim
- **Статус**: Принято (`v1.2.0`)
- **Контекст**: В `v1.1.0` был захардкожен клиентский API-ключ OpenWeatherMap, селектор провайдера усложнял код и нормализацию, а иконки с `openweathermap.org` не работали офлайн и при DPI-ограничениях.
- **Решение**: Полностью перейти на бесплатный и безключевой **Open-Meteo** (Forecast, Air Quality, Geocoding) и **Nominatim** (`reverse` для геолокации с безопасным фолбэком на координаты).
- **Последствия**: Удалён утекший ключ, устранены ошибки несовместимости форматов UTC/локальных дат и сокращено количество сетевых доменов.

## ADR-002: Классические IIFE-модули (`window.SkyCast`) вместо ES-модулей
- **Статус**: Принято (`v1.2.0`)
- **Контекст**: Проверка синтаксиса в `publish_web_check.ps1` выполняется через `new Function(code)`, который не принимает `import`/`export`.
- **Решение**: Оформить `js/core.js`, `js/icons.js`, `js/storage.js`, `js/api.js`, `js/chart.js`, `js/app.js` как классические `'use strict'` IIFE-скрипты с единым пространством имён `window.SkyCast` и подключить их через `<script defer>`.
- **Последствия**: Полная совместимость с локальными шлюзами качества, `file://` и простым HTTP-хостингом на GitHub Pages без сборщиков.

## ADR-003: Строгий CSP без `'unsafe-inline'` и локальный рендер UI
- **Статус**: Принято (`v1.2.0`)
- **Контекст**: Inline-стили, inline-скрипты, `Chart.js` с `cdn.jsdelivr.net`, `Google Fonts` и внешние PNG-иконки ослабляли безопасность и ломали офлайн-режим.
- **Решение**:
  - Убрать `'unsafe-inline'` из `script-src` и `style-src`.
  - Убрать все `style="..."` атрибуты и JS-мутации `.style.*` — состояния, темы и 16 углов стрелки ветра выражать через `data-*` и CSS-классы.
  - Заменить Chart.js на собственный HiDPI `<canvas>` график (`js/chart.js`).
  - Заменить внешние иконки погоды на процедурные SVG (`js/icons.js` через `createElementNS`).
  - Использовать системный стек шрифтов (`--font-sans`, `--font-mono`).

## ADR-004: Безопасное хранение состояния и Service Worker Lifecycle
- **Статус**: Принято (`v1.2.0`)
- **Контекст**: Неограниченный `localStorage` и `API_CACHE_NAME` создавали риск `QuotaExceededError` на общем домене `github.io`; безусловный `self.skipWaiting()` в `install` не позволял пользователю контролировать обновление.
- **Решение**:
  - В `js/storage.js`: ключи `skycast_v2_*`, разовая миграция со старых ключей, строгая валидация схем, TTL 24 ч, лимит 5 городов по координатному ключу.
  - В `sw.js`: убрать безусловный `skipWaiting()` из `install` (переключение только по `SKIP_WAITING`), network-first для навигаций, cache-first для статики, ограничение `API_CACHE_NAME` до 20 записей, исключение геокодинга из SW-кэша.
  - В `js/app.js`: полноценный UX установки ярлыка (`beforeinstallprompt` + `#install-modal` для iOS/desktop) и баннер/тост обновлений с предложением установки.

## ADR-005: Автоматическая генерация PNG-иконок в GitHub Actions
- **Статус**: Принято (`v1.2.0`)
- **Контекст**: Текстовые API-вызовы `push_files` не подходят для бинарных PNG-файлов.
- **Решение**: Хранить эталонный `icons/icon.svg` и `icons/icon-maskable.svg` в репозитории, а `icons/icon-192.png` и `icons/icon-512.png` рендерить через `.github/workflows/sync-icons.yml` (`rsvg-convert`) с `concurrency:` и коммитом `[skip ci]`.
