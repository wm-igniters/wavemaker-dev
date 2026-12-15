# BrightBank – `Feedback` page: form + dialog

```bash
node scripts/wm-scaffold.mjs --app . --page Feedback --like Dashboard --title "Feedback" --nav-action
node scripts/wm-transpile.mjs --app . --in content.studio-markup.html --into src/app/pages/Feedback/Feedback.component.html --json
node scripts/wm-sync-imports.mjs --app . --component Feedback      # adds the whole form family (FormComponent, FormFieldDirective, inputs, textarea, select, dialog…)
node scripts/wm-expressions.mjs --app . --component Feedback --write
```
Runtime checks: fields Email/Rating/Message render; submitting empty does not open the dialog (required validation);
after filling, `feedbackFormSubmit($event, widget, $formData)` stores the data in `stvFeedback`, opens `thanksDialog`
("Thanks raj@example.com, we received your feedback.") and resets the form; OK closes the dialog.

Lesson captured here: before the import sync handled unquoted attributes (`captionposition=top` on `<form wmForm>`),
`FormComponent` was missing and the page failed with `NG0201: No provider found for FormComponent` – the build did not catch it.
