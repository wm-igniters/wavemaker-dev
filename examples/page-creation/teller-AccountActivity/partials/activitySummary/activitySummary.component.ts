import { Component, Injector, Optional, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { UserDefinedExecutionContext } from '@wm/core';
import { initScript } from './activitySummary.component.script';
import { getVariables } from './activitySummary.component.variables';
import { expressionData } from './activitySummary.component.expressions';
import { AppRef, BasePartialComponent } from '@wm/runtime/base';
import { CommonModule } from '@angular/common';
import { PartialParamHandlerDirective as WM_PartialParamHandlerDirective } from '@wm/components/base';
import { PartialContainerDirective as WM_PartialContainerDirective } from '@wm/components/base';
import { PartialDirective as WM_PartialDirective } from '@wm/components/base';
import { ContainerDirective as WM_ContainerDirective } from '@wm/components/base';
import { LabelDirective as WM_LabelDirective } from '@wm/components/basic/label';


const requiredComponentModules = [
    WM_PartialParamHandlerDirective,
	WM_PartialContainerDirective,
	WM_PartialDirective,
	WM_ContainerDirective,
	WM_LabelDirective
];

const requiredPartialModules: any[] = [

];


@Component({
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-partial-activitySummary',
    templateUrl: './activitySummary.component.html',
    styleUrls: ['./activitySummary.component.css'],
    encapsulation: ViewEncapsulation.None,
    providers: [
        {
            provide: UserDefinedExecutionContext,
            useExisting: ActivitySummaryComponent
        }
    ],
    standalone: true,
    imports: [
        ...requiredComponentModules,
        ...requiredPartialModules,
        CommonModule
    ],
})
export class ActivitySummaryComponent extends BasePartialComponent {

    override partialName = 'activitySummary';
    [key: string]: any;


    constructor() {
        super();
        super.init();
    }

    getVariables() {
        return getVariables();
    }

    evalUserScript(Partial: BasePartialComponent, App: AppRef, Utils: any) {
        initScript(Partial, App, Utils);
    }

    getExpressions() {
        return expressionData;
    }

}
