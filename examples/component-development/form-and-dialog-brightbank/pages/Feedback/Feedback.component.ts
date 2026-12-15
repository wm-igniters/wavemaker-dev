import { Component, ViewEncapsulation, NO_ERRORS_SCHEMA, ChangeDetectionStrategy } from '@angular/core';
import { UserDefinedExecutionContext } from '@wm/core';
import { initScript } from './Feedback.component.script';
import { getVariables } from './Feedback.component.variables';
import { expressionData } from './Feedback.component.expressions';
import { CommonModule } from '@angular/common';
import { BasePageComponent } from '@wm/runtime/base';

import { PartialParamHandlerDirective as WM_PartialParamHandlerDirective } from '@wm/components/base';
import { PartialContainerDirective as WM_PartialContainerDirective } from '@wm/components/base';
import { PageDirective as WM_PageDirective } from '@wm/components/page';
import { HeaderComponent as WM_HeaderComponent } from '@wm/components/page/header';
import { ContentComponent as WM_ContentComponent } from '@wm/components/page';
import { LeftPanelDirective as WM_LeftPanelDirective } from '@wm/components/page/left-panel';
import { PageContentComponent as WM_PageContentComponent } from '@wm/components/page';
import { ContainerDirective as WM_ContainerDirective } from '@wm/components/base';

import { HeaderComponent as PartialHeaderComponent} from '../../partials/header/header.component';
import { LeftnavComponent as PartialLeftnavComponent} from '../../partials/leftnav/leftnav.component';
import { LayoutGridRowDirective as WM_LayoutGridRowDirective } from '@wm/components/containers/layout-grid';
import { LayoutGridColumnDirective as WM_LayoutGridColumnDirective } from '@wm/components/containers/layout-grid';
import { LayoutgridDirective as WM_LayoutgridDirective } from '@wm/components/containers/layout-grid';
import { FormFieldDirective as WM_FormFieldDirective } from '@wm/components/data/form';
import { CaptionPositionDirective as WM_CaptionPositionDirective } from '@wm/components/input/caption-position';
import { FormsModule as ngFormsModule } from '@angular/forms';
import { SelectComponent as WM_SelectComponent } from '@wm/components/input/select';
import { FormActionDirective as WM_FormActionDirective } from '@wm/components/data/form';
import { DialogComponent as WM_DialogComponent } from '@wm/components/dialogs/design-dialog';
import { LabelDirective as WM_LabelDirective } from '@wm/components/basic/label';
import { DialogFooterDirective as WM_DialogFooterDirective } from '@wm/components/dialogs';
import { ButtonComponent as WM_ButtonComponent } from '@wm/components/input/button';
import { ReactiveFormsModule as ngReactiveFormsModule } from '@angular/forms';
import { FormWidgetDirective as WM_FormWidgetDirective } from '@wm/components/data/form';
import { LiveActionsDirective as WM_LiveActionsDirective } from '@wm/components/data/form';
import { DependsonDirective as WM_DependsonDirective } from '@wm/components/data/form';
import { LiveFilterDirective as WM_LiveFilterDirective } from '@wm/components/data/form';
import { LiveFormDirective as WM_LiveFormDirective } from '@wm/components/data/form';
import { FormComponent as WM_FormComponent } from '@wm/components/data/form';
import { InputTextComponent as WM_InputTextComponent } from '@wm/components/input/text';
import { InputCalendarComponent as WM_InputCalendarComponent } from '@wm/components/input/text';
import { InputColorComponent as WM_InputColorComponent } from '@wm/components/input/text';
import { InputEmailComponent as WM_InputEmailComponent } from '@wm/components/input/text';
import { InputNumberComponent as WM_InputNumberComponent } from '@wm/components/input/text';
import { TextareaComponent as WM_TextareaComponent } from '@wm/components/input/textarea';


const requiredComponentModules = [
    WM_PartialParamHandlerDirective,
	WM_PartialContainerDirective,
	WM_PageDirective,
	WM_HeaderComponent,
	WM_ContentComponent,
	WM_LeftPanelDirective,
	WM_PageContentComponent,
	WM_ContainerDirective,
	WM_LayoutGridRowDirective,
	WM_LayoutGridColumnDirective,
	WM_LayoutgridDirective,
	WM_FormFieldDirective,
	WM_CaptionPositionDirective,
	ngFormsModule,
	WM_SelectComponent,
	WM_FormActionDirective,
	WM_DialogComponent,
	WM_LabelDirective,
	WM_DialogFooterDirective,
	WM_ButtonComponent,
	ngReactiveFormsModule,
	WM_FormWidgetDirective,
	WM_LiveActionsDirective,
	WM_DependsonDirective,
	WM_LiveFilterDirective,
	WM_LiveFormDirective,
	WM_FormComponent,
	WM_InputTextComponent,
	WM_InputCalendarComponent,
	WM_InputColorComponent,
	WM_InputEmailComponent,
	WM_InputNumberComponent,
	WM_TextareaComponent
];

const requiredCustomWidgetComponents= [

]

const requiredPartialModules: any[] = [
    PartialHeaderComponent,
	PartialLeftnavComponent
];

@Component({
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-page-Feedback',
    templateUrl: './Feedback.component.html',
    styleUrls: ['./Feedback.component.css'],
    encapsulation: ViewEncapsulation.None,
    providers: [
        {
            provide: UserDefinedExecutionContext,
            useExisting: FeedbackComponent
        }
    ],
    standalone: true,
    imports: [
        ...requiredComponentModules,
        ...requiredPartialModules,
        ...requiredCustomWidgetComponents,
        CommonModule,
    ],
})
export class FeedbackComponent extends BasePageComponent {

    override pageName = 'Feedback';
    [key: string]: any;

    constructor() {
        super();
        super.init();
    }

    getVariables() {
        return getVariables();
    }

    evalUserScript(Page, App, Utils) {
        initScript(Page, App, Utils);
    }

    getExpressions() {
        return expressionData;
    }

}
