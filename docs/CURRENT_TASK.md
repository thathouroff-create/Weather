# CURRENT_TASK — SkyCast `v1.9.1` (Astro Map Realism & Polish)
- **Tier**: `M` (Multi-file visual/3D math polish, SW bump, texture upgrade to 2048×1024)
- **Attempt**: `1 / 2`
- **Status**: `PASSED (AUDIT: LGTM, SDET_GATE: PASSED)`

## Scope
1. **Pixel-perfect expand icon** (`index.html`, `css/app.css`, `js/app.js`):
   - Replace Unicode `content: '⤢'` in `.solar-arc-btn::after` with a centered SVG expand badge (`<span class="solar-arc-expand" aria-hidden="true">` with crisp `viewBox="0 0 24 24"` diagonal arrows), positioned top-right of `#solar-arc-slot` inside a `20×20px` circle using `display: flex; align-items: center; justify-content: center`.
   - Keep `id="solar-arc-slot"` as `<button type="button" aria-haspopup="dialog">` and preserve exact mobile sphere sizes (`148×104px` on `360–639px`, `126×90px` on `<360px`).
   - Note: `js/app.js` calls `solarSlot.replaceChildren(Icons.createSolarArc(sunInfo))` — so append the expand badge inside `Icons.createSolarArc` OR render it cleanly via CSS `background-image: url("data:image/svg+xml,...")` (wait: check CSP `img-src 'self' data:` — `data:image/svg+xml` works!) OR even cleaner, append a sibling `<span class="solar-arc-expand">` inside `solarSlot` in `js/app.js` right after `createSolarArc`. Sibling span inside `button` is cleanest, zero `data:` encoding issues, theme-aware via `currentColor`!
2. **Mode 2 (`Система`) real 3D Earth globe with continents & fixed 3D axis** (`js/astro-map.js`):
   - Replace the flat 2D rotated semicircle in `renderSystemMode()` with our **3D orthographic textured Earth sphere** using the already-loaded NASA `earth-day.jpg` & `earth-night.jpg`, lit strictly by the **real 3D Sun direction vector** from Earth's orbital position to the Sun!
   - Compute Earth's **Polar-Star-fixed 3D north-pole axis vector** (tilted `23.44°` in the ecliptic frame, pointing toward the summer solstice side of the Sun), project it through the current `Sistema` camera tilt/yaw, so the axis stays physically fixed in space as you rotate the camera!
   - Reuse fast offscreen pixel buffer (`miniEarthCanvas` / reused `sphereCanvas`) so rendering at `earthR = 18..36px` takes `< 0.5 ms`.
3. **Human-friendly Russian season & perihelion labels** (`js/astro-math.js`, `js/astro-map.js`):
   - Replace `"После зимнего солнцестояния"` / `"Зима · после 21 дек"` with clear Russian:
     - `seasonShortRu`: `'Весна (с 20 мар)'`, `'Лето (с 21 июн)'`, `'Осень (с 22 сен)'`, `'Зима (с 21 дек)'`
     - `seasonLabelRu`: `'Астрономическая весна (с 20 мар)'`, `'Астрономическое лето (с 21 июн)'`, `'Астрономическая осень (с 22 сен)'`, `'Астрономическая зима (с 21 дек)'`
     - Fix genitive typo on narrow Mode 2 pill: `'перигелий (0.983 а.е.)'` / `'афелий (1.017 а.е.)'` (never `'перигелия'`).
4. **Sharper continents with zero lag** (`assets/astro/*` already upgraded to `2048×1024`, `js/astro-map.js`):
   - Add **bilinear texture sampling** in `renderEarthSphere()` (fast `u,v` interpolation between 4 neighboring texels with horizontal wrap around `±180°`).
   - Keep adaptive drag scale (`0.62` during drag for 60 fps) and render at crisp **full `devicePixelRatio` (up to `2×`)** on settle.
5. **Version bump `1.9.0` → `1.9.1`**:
   - Bump `VERSION`, `sw.js` (`?v=1.9.1` — forces fresh `2048×1024` textures into SW cache!), `index.html`, `js/core.js`, `manifest.json`, `README.md`, `CHANGELOG.md`, `ROADMAP.md`, `docs/SPEC.md`, `tests/weather.test.html`.

## Hard Invariants
- Strict CSP (`script-src 'self'`, `style-src 'self'`, `img-src 'self' data:`): 0 inline `style=`, 0 JS `.style.*`, 0 `innerHTML`, 0 external CDN.
- `rAF` stops on `close()`; Focus Trap + `Escape` returning focus to `#solar-arc-slot`.
- Preserve `--surface-card-main` (`560px`), dark-theme default, and full mobile sphere size.
