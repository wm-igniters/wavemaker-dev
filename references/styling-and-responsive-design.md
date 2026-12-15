# Styling and responsive design

## CSS layers (angular.json → build, in load order)

| Layer | File | Scope | Edit? |
|---|---|---|---|
| Global Angular styles | `src/styles.css` | global (usually empty) | rarely |
| WaveMaker base | `src/assets/styles/css/wm-style.css`, `wm-responsive.css` (Bootstrap 3-style grid + widget base) | global | **no** |
| Theme | `src/assets/themes/<Theme>/style.css` → bundle `wm-styles` (injected by post-build) | global, defines CSS custom properties (`--brand-primary`, `--text-color`, `--border-color`, `--app-grid-*`, `--aside-panel-*` …) | avoid; override in app.css |
| App CSS (Studio "app.css") | `src/assets/app.css` → also in `wm-styles` (after the theme) | global – write `.wm-app .your-class` | **yes**, for app-wide rules |
| Component CSS | `<Name>.component.css` | **pre-scoped** text (ViewEncapsulation.None) | **yes**, for page/partial/prefab rules |
| Print | `src/assets/print.css` (media="print") | global | yes |
| Runtime inline styles | widget props (`width`, `margin*`, `color`, `backgroundcolor`, `fontsize`…) | element | via markup |

Only `style.css` of the active theme is bundled (see angular.json `styles`). The theme folder's `.less` files are
sources for Studio's theme builder – the Angular build does not compile LESS. To change theme colours, override CSS
variables in `src/assets/app.css`:

```css
:root { --brand-primary: #0b5fff; }            /* app.css – loads after the theme */
.wm-app .btn-primary { border-radius: 4px; }
```
BrightBank even switches themes at runtime by writing variables from an API (`document.documentElement.style.setProperty(name, value)` in `App.svGetThemePropertyonSuccess`).

## Component CSS must be scoped

Generated component styles are already prefixed – the generator's `scopeComponentStyles` turns
`.panel-group { … }` in Studio into:

```css
.wm-app app-page-customersearch .panel-group .panel-heading + .panel-collapse > .panel-body { padding: 0 20px var(--space-xl); }
.wm-app app-partial-partialexistinguserdashboard .containerRadius { border-radius: 10px; }
.wm-app app-prefab-qrcode .app-qrcode img { width: 99%; }
```
Rule: every selector in `<Name>.component.css` starts with `.wm-app app-<page|partial|prefab>-<lowercased name> `.
Because encapsulation is None, an unscoped selector leaks to every page that is loaded later (and stays after
navigating away). `wm-inspect.mjs` warns about unscoped selectors. A file starting with `/*DISABLE_SCOPING*/` is
intentionally global (generator convention). `@media` blocks: scope the inner selectors.

Prefab extra CSS listed in `prefab-config.ts → resources.styles` (other than `/pages/Main/Main.css`) is loaded at
runtime from `resources/<Prefab>/…`.

## Targeting widgets

Every widget renders with a host class: `app-button`, `app-label`, `app-panel`, `app-grid` (table), `app-list`,
`app-list-item`, `app-form`, `app-liveform`, `app-card`, `app-wizard`, `app-nav`, `app-left-panel`, `app-header`,
`app-textbox`, `app-select`, … plus the `name` attribute (`[name="saveBtn"]`) and any `class` you set. Prefer a
semantic `class="order-summary"` on the widget + `.wm-app app-page-orders .order-summary {…}`.

Dynamic styling:
- `class.bind="Variables.x.dataSet.vip ? 'vip' : ''"`
- `conditionalclass.bind="{'text-danger': row.getProperty('amount') < 0}"` (object form) – common in tables/lists
- `conditionalstyle.bind="{'color': item.color}"`
- From script: `Page.Widgets.label1.class = 'text-success'` or style props (`Page.Widgets.label1.color = '#c00'`).

## Responsive layout

- Grid: `wmLayoutGrid` → `wmLayoutGridRow` → `wmLayoutGridColumn columnwidth="1..12"` (md breakpoint), page panels
  `wmLeftPanel columnwidth="2"` + `wmPageContent columnwidth="10"`.
- Device visibility: `showindevice="xs,sm"` (Studio) → `*wmShowInDevice="'xs,sm'"` (values xs, sm, md, lg, all) –
  TurboMobiles keeps separate desktop/mobile widget trees this way. Requires `ShowInDeviceDirective` import.
- Bootstrap helper classes from wm-style/theme: `col-xs-12`, `hidden-xs`, `visible-xs`, `pull-left`, `text-center`,
  spacing helpers (`p-md`, `m-b-sm`, `padding-vertical-xl`, `margin-0` …), `d-flex-align-center` (theme specific –
  check the theme CSS before using).
- Page events `resize` / `orientationchange` on the root `wmPage` for script-driven layout.

## Assets

Images and files referenced in markup/CSS use app-relative paths `resources/images/imagelists/x.png`; they are copied
from `<app>/resources/` (angular.json assets). Put new images in `resources/images/...`. Fonts/icons come from the theme
(`wi wi-*` WaveMaker icons, `fa fa-*`, theme icon fonts like `fs-*` in Teller).
