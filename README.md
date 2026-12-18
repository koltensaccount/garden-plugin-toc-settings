# TOC Settings

TOC Settings configures table of contents font size, spacing, heading depth, collapsible subsections, and active-section scrolling in Digital Garden.

![TOC Settings in a Digital Garden](screenshot.png)

## Installation

This plugin requires a Digital Garden site with plugin support, using `src/helpers/pluginLoader.js` in the garden template and plugin management in Obsidian.

### Install in Obsidian

1. Open Settings, go to Digital Garden, then Plugins, and select Manage plugins.
2. Choose Browse and install, or choose Install from GitHub and enter `koltensaccount/garden-plugin-toc-settings`.
3. Enable TOC Settings, pick your options, save settings, and let your site rebuild.

### Install into a local Digital Garden repository

```bash
npm run install:garden -- /path/to/your-garden
```

This command copies `garden-plugin.json`, `assets/`, `styles/`, and `templates/` into `src/plugins/toc-settings/` without overwriting existing settings.

## What it does

Configure how your site's table of contents looks and behaves for visitors:

- **Control typography and spacing.** Choose link font size, vertical spacing between headings, desktop scroll height, and padding beside the note.
- **Filter heading depth.** Show only top-level headings, 2 levels, or the full outline, and toggle the table of contents title header.
- **Collapse and expand subheadings.** Visitors can fold nested heading groups with a mouse, touch tap, or `Tab`, `Enter`, and `Space`.
- **Follow the active section.** Highlights the heading currently in view, expands collapsed branches containing it, and scrolls the table of contents to keep it visible. Auto-scrolling pauses while the visitor hovers with a mouse or moves inside the list with a keyboard. When a heading is hidden by depth filtering or folded by Heading Folding, the highlight moves to the nearest visible parent heading.

These options set site-wide defaults during your garden build. They do not add a settings menu to published pages.

## Settings

Configure these options in Obsidian under Settings, then Digital Garden, then Plugins, then TOC Settings:

| Setting | Choices | Default | What it does |
| --- | --- | --- | --- |
| Text size | `Small`, `Medium`, `Large` | `Medium` | Sets table of contents link size to `13px`, `15px`, or `18px`. |
| Space beside the note | `Narrow`, `Comfortable`, `Wide` | `Comfortable` | Adds `10px`, `20px`, or `36px` of left padding between the note and sidebar on desktop layouts. |
| Space between headings | `Compact`, `Comfortable`, `Spacious` | `Comfortable` | Sets `2px`, `5px`, or `8px` of vertical padding and spacing around each heading link. |
| List height | `Short`, `Medium`, `Tall` | `Medium` | Caps table of contents scroll height at `45vh`, `70vh`, or `85vh` on desktop layouts. |
| Headings to show | `Main headings`, `Main + subheadings`, `All headings` | `All headings` | Limits outline depth relative to the highest heading level on each page, such as `H1` only, `H1` and `H2`, or `H1` through `H6`. |
| Show note name | On or Off | On | Shows or hides the table of contents title header. |
| Highlight where I am | On or Off | On | Highlights the active heading as the visitor scrolls. |
| Collapsible subheadings | On or Off | On | Adds collapse and expand buttons beside headings with nested subheadings. |
| Keep current heading visible | On or Off | On | Scrolls the table of contents to follow the active heading when not hovered or keyboard-focused. |

## Compatibility, privacy, and accessibility

- **Skip notes without a table of contents.** On canvas pages or notes without headings, the plugin does nothing and leaves the page unchanged.
- **Coordinate with companion plugins.** Works alongside Heading Folding by mapping folded active headings to the nearest visible ancestor, and alongside Note Lock by pausing auto-follow until a locked note unlocks.
- **Adapt to mobile drawers.** On narrow screens where Digital Garden moves the table of contents into a bottom drawer, the `Space beside the note` spacing and `List height` limits turn off, touch targets expand to `44 px`, and opening the drawer scrolls to the active heading.
- **Store nothing in the browser.** Settings are written into the page at build time. The plugin uses no cookies, `localStorage`, or analytics. Collapsed subsections remain in memory only for the current page view.
- **Support keyboard and screen readers.** Collapse and expand buttons are native `<button>` elements with `Toggle subheadings under ...` labels, `aria-expanded` state updates, visible `:focus-visible` outlines, and `prefers-reduced-motion` support.

## Development

Development requires Node.js 22 or newer and a local Chrome, Chromium, Edge, or Playwright Chromium binary. Set `CHROME_PATH=/path/to/chrome` to specify a browser binary:

```bash
npm ci
npm run check
npm test
```

See [VALIDATION.md](VALIDATION.md) for verification scope and browser limits.

## License

MIT, copyright 2026 koltensaccount.
