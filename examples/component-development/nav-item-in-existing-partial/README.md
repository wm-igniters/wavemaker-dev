# BrightBank – nav entry in the `leftnav` partial

Studio markup transpiled with `--into src/app/partials/leftnav/leftnav.component.html`:
`<wm-nav-item name="nav_feedback"><wm-anchor name="feedbackLink" caption="Feedback" iconclass="wi wi-comment" on-click="Actions.goToPage_Feedback.invoke()"></wm-anchor></wm-nav-item>`
inserted as the last `<li wmNavItem>` of the `<ul wmNav>`. Imports already present; one event expression added.
Runtime: from `#/Settings`, clicking "Feedback" in the left nav opens `#/Feedback`.
