# Styling examples

Component CSS (validated – `pages/AccountActivity/AccountActivity.component.css`): every selector scoped.
```css
.wm-app app-page-accountactivity .activity-count {
    font-weight: 600;
    color: var(--brand-primary, #2b5797);
}
.wm-app app-page-accountactivity .app-grid-layout .app-button + .app-button {
    margin-left: 8px;
}
```
Partial: `.wm-app app-partial-activitysummary .x {…}`; prefab: `.wm-app app-prefab-depositlist .x {…}`.

Unscoped rule detected by the inspector (validated):
```text
WARN  src/app/pages/AccountActivity
      CSS selector ".app-button" is not scoped with ".wm-app app-page-accountactivity" – it applies to the whole app (styles use ViewEncapsulation.None).
```

App-wide (`src/assets/app.css`, loads after the theme):
```css
:root { --brand-primary: #0b5fff; }               /* theme variable override (Infido/SlateBlue/Banking themes use --brand-*) */
.wm-app .btn-primary { text-transform: none; }
@media (max-width: 767px) {
    .wm-app app-page-accountactivity .activity-count { display: block; }
}
```
Responsive markup: `showindevice="xs,sm"` (Studio) → `*wmShowInDevice="'xs,sm'"`; grid `columnwidth`.
