import { Component, Input, Output, EventEmitter } from '@angular/core';

/* Plain Angular standalone component used inside a WaveMaker page (not a WaveMaker widget). */
@Component({
    selector: 'app-sparkline',
    standalone: true,
    template: `<svg class="app-sparkline" [attr.width]="w" height="24" (click)="pick.emit(values.length)">
                 <polyline [attr.points]="points" fill="none" stroke="currentColor" stroke-width="2"/>
               </svg>`
})
export class SparklineComponent {
    @Input() values: number[] = [];
    @Input() w = 120;
    @Output() pick = new EventEmitter<number>();

    get points(): string {
        const vals = this.values || [];
        const max = Math.max(1, ...vals);
        const step = this.w / Math.max(1, vals.length - 1);
        return vals.map((v, i) => `${i * step},${24 - (v / max) * 22}`).join(' ');
    }
}
