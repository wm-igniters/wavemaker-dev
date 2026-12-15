# Plain Angular component inside a WaveMaker page

`sparkline.component.ts` lives in `src/app/extensions/components/` (custom code, not generated).

Page `.ts`:
```ts
import { SparklineComponent } from '../../extensions/components/sparkline.component';
const requiredCustomWidgetComponents= [
    SparklineComponent
]
```
Page `.html` (inside the content block):
```html
<app-sparkline class="activity-sparkline" [values]="sparkValues()" (pick)="onSparkPick($event)"></app-sparkline>
```
Page script:
```js
Page.sparkValues = function() {
    return (Page.Variables.stvActivity.dataSet || []).map(function(t) { return Number(t.amount) || 0; });
};
Page.onSparkPick = function(count) {
    App.Actions.appNotification.invoke({ message: count + ' points in sparkline', class: 'Info' });
};
```
Validated: polyline points computed from the variable data; clicking emits `pick` → toast "2 points in sparkline".
Angular `[ ]`/`( )` bindings evaluate on the page instance directly – no expressions-file entry needed.
