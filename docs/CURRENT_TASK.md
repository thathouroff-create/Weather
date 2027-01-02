# CURRENT_TASK — SkyCast `v1.9.3` (Astro Map UI Alignment & Weather Palette)
- **Tier**: `M` (Multi-file CSS/JS layout, palette sync, light-theme safe-area fix, SW bump)
- **Attempt**: `1 / 2`
- **Status**: `PASSED (AUDIT: LGTM, SDET_GATE: PASSED)`

## Scope
1. **Remove border / vertical lines in header & mode switcher** (`css/astro-map.css`):
   - Remove outer border & bottom divider line on `.astro-header` and remove border on `.astro-mode-tabs` (keep clean subtle pill background with zero vertical lines/border frame around `Глобус | Система`).
2. **Vertical right-edge control rail on BOTH modes** (`css/astro-map.css`, `js/astro-map.js`):
   - Arrange ALL toolbar buttons (`Город`, `День`, `Ночь`, `Сетка`, `−`, `+` on `Глобус`; `−`, `+` on `Система`) in a **vertical column** pinned to the right edge of `.astro-stage` (`right: 12px`, `top: 12px`, `flex-direction: column`).
   - On narrow mobile (`<= 520px`), compact cleanly to crisp `40×40px` icon-only (or tight icon + micro label) buttons so the globe/system canvas stays wide open and unobstructed!
3. **Align close button (`×`) on the exact same vertical X-axis as `−`, `+`, and controls** (`css/astro-map.css`):
   - Give `.astro-header` right padding = `12px` (identical to `.astro-controls` `right: 12px`), and give `.astro-close-btn` exact same width (`40px`) as the vertical control rail buttons so their center X coordinates match to the pixel (`dx === 0`) on BOTH mobile `375px` and desktop `1280px`!
4. **Move season & perihelion off the canvas into the bottom info block** (`js/astro-map.js`, `css/astro-map.css`):
   - Remove the floating pill drawn on the `<canvas>` in `renderSystemMode()` so both `Глобус` and `Система` canvases are completely clean and uncluttered.
   - Display the season + perihelion/aphelion note directly inside **`#astro-info-season`** in the bottom info block (e.g., `Зима (с 21 дек) · перигелий (0.983 а.е.)`, wrapping cleanly on narrow screens with zero truncation).
5. **Sync modal chrome with SkyCast's main weather color palette** (`css/astro-map.css`):
   - Reuse SkyCast's real CSS custom properties from `css/app.css` (`--surface-card`, `--bg-card`, `--glass-border`, `--text-main`, `--text-muted`, `--accent-sky`, `--btn-bg`, etc. — read `css/app.css` `:root` and `[data-theme="light"]` first to use the exact variable names!).
   - Keep the **inner `<canvas>` space stage** deep starry cosmic dark (`#030712`..`#0c1733`) so stars, terminator, and night city lights always remain vivid in BOTH dark and light themes.
6. **Fix white top stripe in light theme** (`css/astro-map.css`, `js/astro-map.js`):
   - Ensure `.astro-modal-backdrop` covers `inset: 0` with full-bleed opaque/matching background up into `env(safe-area-inset-top)` (remove gap above modal card on mobile full-screen layout so no white strip peeks through).
   - While `#astro-modal` is open, sync `meta[name="theme-color"]` to match the modal header color (dark theme header or light theme header — no jarring mismatched white strip!), and restore the original `theme-color` on `close()`.
7. **Version bump `1.9.2` → `1.9.3`**:
   - Update `VERSION`, `sw.js`, `index.html`, `js/core.js`, `manifest.json`, `README.md`, `CHANGELOG.md`, `ROADMAP.md`, `docs/SPEC.md`, `tests/weather.test.html`.

## Hard Invariants
- Strict CSP (`script-src 'self'`, `style-src 'self'`, `img-src 'self' data:`): 0 inline `style=`, 0 JS `.style.*`, 0 `innerHTML`.
- `rAF` stops on `close()`; Focus Trap + `Escape` returning focus to `#solar-arc-slot`.
- Zero horizontal scroll on `320px–1440px`, WCAG `>= 4.5:1` contrast in both `dark` and `light` themes.
- Preserve existing weather page (`--surface-card-main`, `.solar-arc-btn`, `148×104px` mobile sphere).
