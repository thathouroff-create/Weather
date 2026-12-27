# SkyCast — Weather PWA (`v1.5.3`)

Быстрое, автономное и безопасное прогрессивное веб-приложение прогноза погоды без рекламных трекеров, ключей API и сторонних CDN.

- **Открыть онлайн**: https://thathouroff-create.github.io/Weather/
- **Версия**: `1.5.3` (см. [CHANGELOG.md](CHANGELOG.md) и [ROADMAP.md](ROADMAP.md))

## ✨ Возможности

- **Точные данные без ключей**: прогноз, качество воздуха (AQI) и поиск городов на базе **Open-Meteo**, каскадный обратный геокодинг по координатам через **BigDataCloud**, **Photon** и **OpenStreetMap Nominatim**.
- **Полная автономность и RU/DPI-устойчивость**: локальные анимированные SVG-иконки (`js/icons.js`), собственный HiDPI `<canvas>` график на 6 дней (`js/chart.js`) и системный стек шрифтов — **ноль внешних CDN**.
- **Умный почасовой и 6-дневный прогноз**:
  - 12 ближайших часов, начиная строго с текущего часа выбранного города (с дневными/ночными иконками);
  - 6 уникальных дней в симметричной сетке (2×3 / 3×2 / 6×1) с минимумом/максимумом, вероятностью осадков и плавной кривой температурного тренда;
  - метрическая система (`°C`, `м/с`, `мм рт.ст.`, `км`), реальная видимость, УФ-индекс, вероятность осадков, влажность, давление, ветер.
- **Качество воздуха (AQI)**: европейский индекс (включая `0`) и цветовая индикация для всех 6 загрязнителей (`PM2.5`, `PM10`, `NO₂`, `O₃`, `SO₂`, `CO`).
- **Установка ярлыка на рабочий стол / главный экран**:
  - встроенная кнопка **«Установить»** в шапке приложения (нативный диалог `beforeinstallprompt` + инструкция для Desktop Chrome/Edge, Android и iOS Safari);
  - при выходе новой версии появляется баннер **«Обновить»** с быстрой кнопкой установки ярлыка;
  - после обновления в браузерном режиме показывается уведомление с предложением установить ярлык;
  - быстрые ярлыки запуска (`shortcuts`): **«Моя погода (GPS)»** (`#geo`) и **«Поиск города»** (`#search`).
- **Офлайн-режим**: кэширование статики и последних прогнозов (до 5 городов в `localStorage` с TTL 24 ч и до 20 ответов API в Service Worker) с честным баннером времени сохранённых данных.
- **Доступность и безопасность**: WCAG 2.1 AA (контраст `>= 4.5:1`, навигация с клавиатуры, `aria-*`, разрешённый зум, `prefers-reduced-motion`, `safe-area-inset-*`), строгий CSP без `'unsafe-inline'`, отсутствие динамического `innerHTML`.

## 📲 Как установить ярлык на устройство

1. Откройте [SkyCast](https://thathouroff-create.github.io/Weather/) в браузере.
2. Нажмите кнопку **«Установить»** в верхней панели приложения (или воспользуйтесь кнопкой **«Ярлык»** в баннере обновления):
   - **Windows / macOS (Chrome, Edge)**: подтвердите системное окно установки — ярлык появится на рабочем столе и в меню приложений.
   - **Android (Chrome)**: подтвердите установку или откройте меню `⋮` → *«Добавить на главный экран»*.
   - **iPhone / iPad (Safari)**: нажмите *«Поделиться»* → *«На экран „Домой“»*.

## 🏗 Архитектура

```text
Weather/
├── index.html                  # Семантическая разметка и строгий CSP
├── manifest.json               # Web App Manifest, иконки и ярлыки (#geo, #search)
├── sw.js                       # Service Worker (APP_VERSION 1.5.3, network-first navigate)
├── css/
│   └── app.css                 # Темы Dark/Light, погодные слои, WCAG AA, 16 углов ветра
├── js/
│   ├── core.js                 # Чистое ядро: WMO, нормализация API, AQI, единицы, таймзоны
│   ├── icons.js                # Локальные процедурные SVG-иконки (createElementNS)
│   ├── storage.js              # Валидируемый localStorage с миграцией и TTL/LRU-лимитом
│   ├── api.js                  # Open-Meteo + Nominatim с AbortController и таймаутами
│   ├── chart.js                # Интерактивный HiDPI <canvas> график на 6 дней
│   └── app.js                  # UI-контроллер, event delegation, PWA install/update UX
├── icons/
│   ├── icon.svg                # Эталонная векторная иконка
│   ├── icon-maskable.svg       # Maskable-иконка для адаптивных лаунчеров
│   ├── icon-192.png            # Генерируется автоматически в GitHub Actions
│   ├── icon-512.png            # Генерируется автоматически в GitHub Actions
│   ├── icon-maskable-192.png   # Maskable PNG для Android WebAPK (из CI)
│   └── icon-maskable-512.png   # Maskable PNG для Android WebAPK (из CI)
├── tests/
│   └── weather.test.html       # Unit- и Black-Box тесты ядра, хранилища, CSP и UI
├── docs/
│   ├── SPEC.md                 # Спецификация и критерии приёмки AC-1..AC-12
│   └── ADR.md                  # Архитектурные решения
└── .github/workflows/
    ├── ci.yml                  # CI-шлюз: версии, JS-парсинг, CSP, CSS и ассеты
    └── sync-icons.yml          # Автогенерация PNG и maskable PNG из SVG
```

Все JS-файлы написаны как классические IIFE-модули (`window.SkyCast.*`), поэтому проект работает без сборщика, Node.js или транспиляции.

## 🧪 Локальный запуск и проверка

Откройте папку любым статическим HTTP-сервером (для работы Service Worker и `tests/weather.test.html` нужен `http://localhost`):

```powershell
# Пример через Python
python -m http.server 8080
# Приложение: http://localhost:8080/
# Тесты:      http://localhost:8080/tests/weather.test.html
```

В среде Antigravity доступны все автоматические шлюзы из `WEB_TEAMWORK.md`:
- `web_sast_scan.ps1 -Strict` (безопасность и CSP)
- `audit_pwa.ps1 -Strict` (манифест, SW, версии, доступность)
- `pwa_collision_check.ps1 -Strict` (320px, 375px, 320px@135%)
- `run_web_tests.ps1` (прогон `tests/weather.test.html`)
- `chrome_cdp_matrix.ps1` (скриншоты 1440/768/375/320 + 135%)
- `publish_web_check.ps1 -Strict` (гигиена, SemVer, JS parse, live HTTP 200)

## 📄 Источники данных

- Погода, геокодинг и качество воздуха: [Open-Meteo](https://open-meteo.com/)
- Обратный геокодинг: [OpenStreetMap / Nominatim](https://www.openstreetmap.org/copyright)
