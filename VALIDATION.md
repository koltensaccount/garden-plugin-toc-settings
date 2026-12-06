# Validation

Validated for `v1.1.0` on Node 22 with headless Chromium via Playwright.

## Standalone checks

- `npm run check`: Validates `garden-plugin.json`, `package.json` version parity, declared asset paths, setting schemas, `screenshot.png` PNG header and dimensions, and JavaScript syntax across the repository.
- `npm test`: Runs `tests/browser.test.cjs` in headless Chromium against Digital Garden layout fixtures covering:
  - Safe JSON config rendering (`templates/config.njk` escaping `<`, `\u2028`, `\u2029` and defaulting empty settings cleanly) without mutating `window.DG_TOC_SETTINGS` or accepting prototype keys.
  - Hierarchy alignment, hanging wrapped text, nested child indentation, and narrow `320px` wrapping with `Large` text size.
  - Touch target sizing (`>= 36px` desktop, `>= 44px` mobile/coarse), `cursor: pointer`, icon-only chevron rotation, `:focus-visible` outline visibility without clipping, and absence of obscuring `title` tooltips.
  - Keyboard activation (`Enter` and `Space`) on collapsible subheading buttons.
  - Active-heading auto-follow scrolling, non-stalling behavior after mouse clicks and touch taps, keyboard `:focus-visible` pause, `followActive: false`, and mobile bottom sheet `.is-open` scroll sync.
  - Observer, event listener, and `requestAnimationFrame` teardown via `dgTocDestroy()` and detached DOM cleanup.
  - Heading depth filtering (`Main headings`, `Main + subheadings`, `All headings`), empty nested list hiding, stale `.toc-active` clearing when an `H2` precedes `H1`, `showTitle: false`, `collapsible: false`, and `highlightActive: false`.
  - Companion events from Heading Folding (`[data-dg-fold-hidden]` + `dg:fold-change`) and Note Lock (`dg-note-locked` + `dg:note-unlocked`).
  - Light and Dark themes, idempotent repeated initialization, notes without a Table of Contents, and zero horizontal overflow at `1600px`, `1100px`, `430px`, `390px`, and `320px`.

## Screenshot

`screenshot.png` is captured directly in headless Chromium from a synthetic sample note rendered with the plugin's actual CSS and JavaScript, showing the note column alongside the Table of Contents with an expanded section, a collapsed section, and the highlighted active heading.

## Limits

- Automated browser checks run in headless Chromium; Firefox, Safari/WebKit, and physical touch hardware have not been tested separately.
- Relies on CSS `:has()` (supported in modern browsers) alongside runtime `hidden` attributes to hide empty filtered parent items and sub-lists.
- Expects standard Digital Garden `#page-panel`, `.sidebar-container`, `.toc-title-container`, and `.toc-container` markup.
- Works with Digital Garden's default full-document page navigation; changing plugin settings requires rebuilding the site.
