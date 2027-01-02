# CURRENT_TASK — SkyCast `v1.12.0` (Seamless Weather Animations Upgrade)
- **Tier**: `M` (Multi-file JS/CSS/HTML/SW/tests feature upgrade + visual screenshot verification)
- **Attempt**: `1 / 2`
- **Status**: `BUILDER_READY`

## Scope
1. **Pure FX Classifier in `js/core.js`**:
   - Add and export `getWeatherFxState(cur, dailyToday, lat)` returning `{ effect, subtype, intensity, windTilt, twilight, aurora }`:
     - `effect`: existing `getWmoMeta(code, isDay).effect` (`clear` | `cloudy` | `fog` | `rain` | `snow` | `storm`)
     - `subtype`: `'freezing'` (56, 57, 66, 67), `'hail'` (96, 99), `'drizzle'` (51, 53, 55), or `'default'`
     - `intensity`: `'light'` (51, 53, 61, 71, 77, 80), `'heavy'` (57, 65, 67, 75, 82, 86, 96, 99), else `'moderate'`
     - `windTilt`: `'gale'` (`windSpeedMs >= 9` or `windGustsMs >= 13`), `'breeze'` (`windSpeedMs >= 4`), else `'calm'`
     - `twilight`: `true` when `cur.timeIso` local HH:MM is within `±45 min` of `dailyToday.sunriseIso` or `dailyToday.sunsetIso` (safe `false` on missing/invalid values)
     - `aurora`: `true` when `!cur.isDay && effect === 'clear' && Number.isFinite(lat) && Math.abs(lat) >= 55 && cur.temp !== null && cur.temp <= 0`
2. **Apply `data-*` FX Attributes in `js/app.js`**:
   - In `renderWeather(weather, aqi)`, compute `var fx = Core.getWeatherFxState(cur, weather.daily && weather.daily[0], weather.city && weather.city.lat);` and set on `#main-card` (and `data-twilight` on `body`):
     - `data-wx-intensity`, `data-wx-subtype`, `data-wind-tilt`, `data-twilight` (`"true"`/`"false"`), `data-aurora` (`"true"`/`"false"`).
3. **Add New Seamless Layers in `index.html` (`.weather-bg`)**:
   - Keep existing layers and add `.fx-stars`, `.fx-twilight`, `.fx-wind`, `.fx-ice`, `.fx-polar-aurora` (all `aria-hidden="true"` inside `.weather-bg`).
4. **Seamless Tile-Exact CSS Loops in `css/app.css`**:
   - Zero-jump continuous `linear infinite` loops (`translate3d` by EXACT `background-size` tile width/height; NO `alternate` reversal pauses on clouds/fog):
     - `.fx-clouds`: `inset: 0 -320px 0 0; background-size: 320px 220px; animation: cloudDriftSeamless 28s linear infinite`
     - `.fx-fog`: `inset: 0 -240px 0 0; background-size: 240px 260px; animation: fogDriftSeamless 18s linear infinite`
     - `.fx-rain` (`light`/`moderate`/`heavy` speed & opacity) + `breeze`/`gale` diagonal seamless tile (`rainDriftDiag` shifting `(-140px, 180px)` on `140px × 180px` tile)
     - `.fx-snow` (`light`/`moderate`/`heavy` speed & opacity) + `gale` blizzard diagonal seamless tile (`snowDriftDiag` shifting `(-200px, 200px)` on `200px × 200px` tile)
     - `.fx-ice` (freezing rain / hail crisp icy diagonal seamless tile `160px × 160px`)
     - `.fx-wind` (seamless horizontal wind-gust streaks `220px × 140px` on `gale`, subtle on `breeze` with precip/clouds)
     - `.fx-stars` (night clear sky twinkling stars, two phase-offset static opacity layers — zero jump)
     - `.fx-twilight` (golden-hour warm glow when `data-twilight="true"`)
     - `.fx-polar-aurora` (subtle emerald-violet high-latitude frosty night glow when `data-aurora="true"`)
   - Full **light & dark theme** contrast tuning + `prefers-reduced-motion: reduce` disables new animations too.
   - Maintain crisp text legibility on `#main-card` (`opacity` kept balanced).
5. **Unit Tests (`tests/weather.test.html`)**:
   - Add tests for `Core.getWeatherFxState` covering drizzle/rain/freezing/hail/snow/storm, intensity tiers, windTilt, twilight window (`±45 min`, midnight-safe, null-safe), and aurora trigger.
6. **Version bump `1.11.0` → `1.12.0`** across `VERSION`, `sw.js`, `index.html`, `js/core.js`, `manifest.json`, `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `docs/SPEC.md`, `tests/weather.test.html`.

## Hard Invariants
- Strict CSP (`script-src 'self'`, `style-src 'self'`, `img-src 'self' data:`): 0 inline `style=`, 0 JS `.style.*`, 0 `innerHTML`.
- Existing Astro Map (`js/astro-map.js`, `js/astro-math.js`, `css/astro-map.css`) untouched.
- Mobile hero & dark-theme default preserved.
