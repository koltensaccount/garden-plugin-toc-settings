# TOC Settings

Make long notes easier to navigate with readable Table of Contents spacing, heading-depth filters, collapsible subsections, and automatic scrolling to the active section.

![TOC Settings in a Digital Garden](screenshot.png)

## Installation

**Prerequisites:** A Digital Garden site with plugin support enabled (`src/helpers/pluginLoader.js` in the garden template and plugin management in Obsidian).

### Option 1: Install in Obsidian

1. Open **Settings > Digital Garden > Plugins > Manage plugins**.
2. Choose **Browse & install** (or **Install from GitHub** and enter `koltensaccount/garden-plugin-toc-settings`).
3. Enable **TOC Settings**, adjust your preferences, save settings, and let your site rebuild.

### Option 2: Install into a local Digital Garden repository

```bash
npm run install:garden -- /path/to/your-garden
```

This copies only the plugin runtime files (`garden-plugin.json`, `assets/`, `styles/`, and `templates/`) into `src/plugins/toc-settings/` without overwriting existing settings.

## What It Does

Configure how your site's Table of Contents looks and behaves for visitors:

- **Readable typography and spacing:** Pick font size, vertical spacing between headings, desktop scroll height, and breathing room beside the note.
- **Heading depth filtering:** Show only top-level headings, two levels, or the full outline, and optionally hide the Table of Contents title header.
- **Collapsible subheadings:** Visitors can collapse or expand nested heading groups with a mouse, touch tap, or keyboard (`Tab`, `Enter`, `Space`).
- **Smart active-heading tracking:** Highlights the section the visitor is reading, automatically expands collapsed branches containing it, and scrolls the Table of Contents to keep it in view (pausing while hovering with a mouse or navigating inside the list with a keyboard). If a heading is hidden by depth filtering or folded by the Heading Folding plugin, the highlight moves up to the nearest visible parent heading.

*Note: These options set site-wide defaults during your garden build. They do not add a public settings menu to published pages.*

## Settings

Configure these options in **Settings > Digital Garden > Plugins > TOC Settings**:

| Setting | Choices | Default | What it does |
| --- | --- | --- | --- |
| **Text size** | `Small`, `Medium`, `Large` | `Medium` | Adjusts Table of Contents link size (`13px`, `15px`, or `18px`). |
| **Space beside the note** | `Narrow`, `Comfortable`, `Wide` | `Comfortable` | Adds left padding (`10px`, `20px`, or `36px`) between the note and sidebar on desktop layouts. |
| **Space between headings** | `Compact`, `Comfortable`, `Spacious` | `Comfortable` | Sets vertical padding (`2px`, `5px`, or `8px`) and spacing around each heading link. |
| **List height** | `Short`, `Medium`, `Tall` | `Medium` | Limits the Table of Contents scroll height (`45vh`, `70vh`, or `85vh`) on desktop layouts. |
| **Headings to show** | `Main headings`, `Main + subheadings`, `All headings` | `All headings` | Controls outline depth relative to the highest heading level on each page (for example, `H1` only, `H1-H2`, or `H1-H6`). |
| **Show note name** | On / Off | On | Shows or hides the Table of Contents title header. |
| **Highlight where I am** | On / Off | On | Highlights the currently active heading as the visitor scrolls. |
| **Collapsible subheadings** | On / Off | On | Adds collapse/expand buttons beside headings that have nested subheadings. |
| **Keep current heading visible** | On / Off | On | Auto-scrolls the Table of Contents to follow the active heading when not hovered or keyboard-focused. |

## Compatibility, Privacy, and Accessibility

- **Works with any Digital Garden note:** If a note has no Table of Contents (such as a canvas page or a note without headings), the plugin does nothing and leaves the page untouched.
- **Companion plugin support:** Works cleanly alongside Heading Folding (mapping folded active headings to the nearest visible ancestor) and Note Lock (pausing auto-follow until a locked note is unlocked).
- **Mobile-friendly layout:** On narrow screens where Digital Garden moves the Table of Contents into a bottom drawer, desktop-only spacing (`Space beside the note`) and height limits (`List height`) automatically turn off, touch targets expand to 44px, and opening the drawer syncs to the active heading.
- **No tracking or browser storage:** Settings are embedded in the page during build. The plugin does not use cookies, `localStorage`, or analytics; any subsections a visitor collapses stay in memory only for the current page view.
- **Keyboard and screen-reader support:** Collapse/expand controls are native `<button>` elements with descriptive labels (`Toggle subheadings under ...`), `aria-expanded` state updates, visible `:focus-visible` outlines, and `prefers-reduced-motion` support.

## Development

Requires Node 22+ and a local Chrome, Chromium, Edge, or Playwright Chromium binary (`CHROME_PATH=/path/to/chrome` overrides auto-discovery).

```bash
npm ci
npm run check
npm test
```

See [VALIDATION.md](VALIDATION.md) for current verification scope and browser limits.

## License

MIT, copyright 2026 koltensaccount.
