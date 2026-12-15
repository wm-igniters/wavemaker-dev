import { Component, ViewEncapsulation, NO_ERRORS_SCHEMA, ChangeDetectionStrategy } from '@angular/core';
import { UserDefinedExecutionContext } from '@wm/core';
import { initScript } from './AccountActivity.component.script';
import { getVariables } from './AccountActivity.component.variables';
import { expressionData } from './AccountActivity.component.expressions';
import { CommonModule } from '@angular/common';
import { BasePageComponent } from '@wm/runtime/base';
import { SparklineComponent } from '../../extensions/components/sparkline.component';

import { PartialParamHandlerDirective as WM_PartialParamHandlerDirective } from '@wm/components/base';
import { PartialContainerDirective as WM_PartialContainerDirective } from '@wm/components/base';
import { PageDirective as WM_PageDirective } from '@wm/components/page';
import { ContentComponent as WM_ContentComponent } from '@wm/components/page';
import { LeftPanelDirective as WM_LeftPanelDirective } from '@wm/components/page/left-panel';
import { PageContentComponent as WM_PageContentComponent } from '@wm/components/page';
import { ContainerDirective as WM_ContainerDirective } from '@wm/components/base';

import { LeftnavComponent as PartialLeftnavComponent} from '../../partials/leftnav/leftnav.component';
import { LayoutGridRowDirective as WM_LayoutGridRowDirective } from '@wm/components/containers/layout-grid';
import { LayoutGridColumnDirective as WM_LayoutGridColumnDirective } from '@wm/components/containers/layout-grid';
import { LayoutgridDirective as WM_LayoutgridDirective } from '@wm/components/containers/layout-grid';
import { LabelDirective as WM_LabelDirective } from '@wm/components/basic/label';
import { FormsModule as ngFormsModule } from '@angular/forms';
import { ButtonComponent as WM_ButtonComponent } from '@wm/components/input/button';
import { ReactiveFormsModule as ngReactiveFormsModule } from '@angular/forms';
import { PaginationModule as ngxPaginationModule } from 'ngx-bootstrap/pagination';
import { PaginationComponent as WM_PaginationComponent } from '@wm/components/data/pagination';
import { BsDropdownModule as ngxBsDropdownModule } from 'ngx-bootstrap/dropdown';
import { MenuDropdownComponent as WM_MenuDropdownComponent } from '@wm/components/navigation/menu';
import { NavigationControlDirective as WM_NavigationControlDirective } from '@wm/components/navigation/menu';
import { NavComponent as WM_NavComponent } from '@wm/components/navigation/menu';
import { NavItemDirective as WM_NavItemDirective } from '@wm/components/navigation/menu';
import { MenuComponent as WM_MenuComponent } from '@wm/components/navigation/menu';
import { TooltipModule as ngxTooltipModule } from 'ngx-bootstrap/tooltip';
import { ListItemDirective as WM_ListItemDirective } from '@wm/components/data/list';
import { ListComponent as WM_ListComponent } from '@wm/components/data/list';
import { TableActionDirective as WM_TableActionDirective } from '@wm/components/data/table';
import { TableCUDDirective as WM_TableCUDDirective } from '@wm/components/data/table';
import { TableFilterSortDirective as WM_TableFilterSortDirective } from '@wm/components/data/table';
import { TableColumnDirective as WM_TableColumnDirective } from '@wm/components/data/table';
import { TableColumnGroupDirective as WM_TableColumnGroupDirective } from '@wm/components/data/table';
import { TableRowDirective as WM_TableRowDirective } from '@wm/components/data/table';
import { TableRowActionDirective as WM_TableRowActionDirective } from '@wm/components/data/table';
import { AnchorComponent as WM_AnchorComponent } from '@wm/components/basic/anchor';
import { TableComponent as WM_TableComponent } from '@wm/components/data/table';
import { InputTextComponent as WM_InputTextComponent } from '@wm/components/input/text';
import { InputCalendarComponent as WM_InputCalendarComponent } from '@wm/components/input/text';
import { InputColorComponent as WM_InputColorComponent } from '@wm/components/input/text';
import { InputEmailComponent as WM_InputEmailComponent } from '@wm/components/input/text';
import { InputNumberComponent as WM_InputNumberComponent } from '@wm/components/input/text';
import { FormWidgetDirective as WM_FormWidgetDirective } from '@wm/components/data/form';
import { NumberComponent as WM_NumberComponent } from '@wm/components/input/number';
import { ActivitySummaryComponent as PartialActivitySummaryComponent} from '../../partials/activitySummary/activitySummary.component';
import { PartialParamDirective as WM_PartialParamDirective } from '@wm/components/base';
import { TextareaComponent as WM_TextareaComponent } from '@wm/components/input/textarea';


const requiredComponentModules = [
    WM_PartialParamHandlerDirective,
	WM_PartialContainerDirective,
	WM_PageDirective,
	WM_ContentComponent,
	WM_LeftPanelDirective,
	WM_PageContentComponent,
	WM_ContainerDirective,
	WM_LayoutGridRowDirective,
	WM_LayoutGridColumnDirective,
	WM_LayoutgridDirective,
	WM_LabelDirective,
	ngFormsModule,
	WM_ButtonComponent,
	ngReactiveFormsModule,
	ngxPaginationModule,
	WM_PaginationComponent,
	ngxBsDropdownModule,
	WM_MenuDropdownComponent,
	WM_NavigationControlDirective,
	WM_NavComponent,
	WM_NavItemDirective,
	WM_MenuComponent,
	ngxTooltipModule,
	WM_ListItemDirective,
	WM_ListComponent,
	WM_TableActionDirective,
	WM_TableCUDDirective,
	WM_TableFilterSortDirective,
	WM_TableColumnDirective,
	WM_TableColumnGroupDirective,
	WM_TableRowDirective,
	WM_TableRowActionDirective,
	WM_AnchorComponent,
	WM_TableComponent,
	WM_InputTextComponent,
	WM_InputCalendarComponent,
	WM_InputColorComponent,
	WM_InputEmailComponent,
	WM_InputNumberComponent,
	WM_FormWidgetDirective,
	WM_NumberComponent,
	WM_PartialParamDirective,
	WM_TextareaComponent
];

const requiredCustomWidgetComponents= [
    SparklineComponent
]

const requiredPartialModules: any[] = [
    PartialLeftnavComponent,
	PartialActivitySummaryComponent
];

@Component({
    changeDetection: ChangeDetectionStrategy.Eager,
    selector: 'app-page-AccountActivity',
    templateUrl: './AccountActivity.component.html',
    styleUrls: ['./AccountActivity.component.css'],
    encapsulation: ViewEncapsulation.None,
    providers: [
        {
            provide: UserDefinedExecutionContext,
            useExisting: AccountActivityComponent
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
export class AccountActivityComponent extends BasePageComponent {

    override pageName = 'AccountActivity';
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
