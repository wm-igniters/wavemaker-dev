# Examples

Every file under `page-creation/` and `component-development/` comes from changes made to copies of the reference apps
with this skill's workflow, compiled with `npm run build -- --configuration=development`, and exercised in headless
Chrome (backend calls stubbed). `*.diff` files are unified diffs against the untouched generated app.

| Folder | What it shows | App |
|---|---|---|
| `page-creation/teller-AccountActivity/` | New secured-app page (public route) with table, buttons, bound labels, a partial with params, a CRUD variable with `onBeforeDatasetReady`/`onSuccess`/`onError`, scoped CSS, nav action; new partial; registrations | Teller |
| `component-development/form-and-dialog-brightbank/` | New page with a form (email/select/textarea, required validation), submit handler with `$formData`, model variable, dialog with bound text and footer button | BrightBank |
| `component-development/add-button-to-existing-page/` | Button inserted into an existing page header + caption change + navigation with page params | Teller CustomerSearch |
| `component-development/nav-item-in-existing-partial/` | New nav entry in the left navigation partial | BrightBank leftnav |
| `component-development/custom-angular-component/` | Plain Angular standalone component used inside a WaveMaker page | Teller AccountActivity |
| `variable-invocation/` | Invoking variables from markup and script, inputs, chaining | — |
| `data-binding/` | Binding forms that were exercised (labels, tables, forms, partial params, formatters) | — |
| `event-handling/` | Handler signatures with real examples | — |
| `api-integration/` | servicedef entry + variable for an existing backend operation; direct call; HttpService; **`project-source-ngskill/`: services from the project source → servicedefs + generated HttpClient service bound to a list** | ngSkill (12.x) build + browser |
| `styling/` | Scoped component CSS, app-wide overrides, theme variables | — |
| `debugging/` | Four fault-injection cases with exact symptoms and fixes | Teller |
