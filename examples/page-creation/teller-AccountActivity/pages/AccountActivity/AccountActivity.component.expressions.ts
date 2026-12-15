export const expressionData = {
    "'Account activity for ' + (pageParams.accNumber || 'all accounts')": [function(_plus, _minus, _isDef, getPPVal, _ppc, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.pageParams;
            v2 = v1&&v1.accNumber;
            v3 = v2;
            if(!v2){;v3="all accounts";};
            v4 = _plus("Account activity for ",v3);
            return v4;
        },
        []
    ],
    "Variables.stvActivity.dataSet.length + ' transactions'": [function(_plus, _minus, _isDef, getPPVal, _ppc, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, v5, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.Variables;
            v2 = v1&&v1.stvActivity;
            v3 = v2&&v2.dataSet;
            v4 = v3&&v3.length;
            v5 = _plus(v4," transactions");
            return v5;
        },
        []
    ],
    "Variables.stvActivity.dataSet": [function(_plus, _minus, _isDef, getPPVal, _ppc, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.Variables;
            v2 = v1&&v1.stvActivity;
            v3 = v2&&v2.dataSet;
            return v3;
        },
        []
    ],
    "Variables.stvActivity": [function(_plus, _minus, _isDef, getPPVal, _ppc, _ctx, locals) {
            "use strict";
            var v0, v1, v2, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.Variables;
            v2 = v1&&v1.stvActivity;
            return v2;
        },
        []
    ],
    "true": [function(_plus, _minus, _isDef, getPPVal, _ppc, _ctx, locals) {
            "use strict";
            var v0, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            return true;
        },
        []
    ],
    "refreshBtnClick($event, widget)": [function(_plus, _minus, _isDef, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.$event;
            v2 = ctx&&ctx.widget;
            v3 = ctx&&ctx.refreshBtnClick;
            v4 = v3&&v3.bind(_ctx)(v1,v2);
            return v4;
        },
        []
    ],
    "Actions.goToPage_CustomerSearch.invoke()": [function(_plus, _minus, _isDef, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.Actions;
            v2 = v1&&v1.goToPage_CustomerSearch;
            v3 = v2&&v2.invoke;
            v4 = v3&&v3.bind(v2)();
            return v4;
        },
        []
    ],
    "activityTableRowselect($event, widget, row)": [function(_plus, _minus, _isDef, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, v5, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.$event;
            v2 = ctx&&ctx.widget;
            v3 = ctx&&ctx.row;
            v4 = ctx&&ctx.activityTableRowselect;
            v5 = v4&&v4.bind(_ctx)(v1,v2,v3);
            return v5;
        },
        []
    ],
    "svActivityonBeforeDatasetReady(variable, data, options)": [function(_plus, _minus, _isDef, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, v5, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.variable;
            v2 = ctx&&ctx.data;
            v3 = ctx&&ctx.options;
            v4 = ctx&&ctx.svActivityonBeforeDatasetReady;
            v5 = v4&&v4.bind(_ctx)(v1,v2,v3);
            return v5;
        },
        []
    ],
    "svActivityonSuccess(variable, data, options)": [function(_plus, _minus, _isDef, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, v5, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.variable;
            v2 = ctx&&ctx.data;
            v3 = ctx&&ctx.options;
            v4 = ctx&&ctx.svActivityonSuccess;
            v5 = v4&&v4.bind(_ctx)(v1,v2,v3);
            return v5;
        },
        []
    ],
    "svActivityonError(variable, data, options)": [function(_plus, _minus, _isDef, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, v5, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.variable;
            v2 = ctx&&ctx.data;
            v3 = ctx&&ctx.options;
            v4 = ctx&&ctx.svActivityonError;
            v5 = v4&&v4.bind(_ctx)(v1,v2,v3);
            return v5;
        },
        []
    ],
    "pageParams.accNumber": [function(_plus, _minus, _isDef, getPPVal, _ppc, _ctx, locals) {
            "use strict";
            var v0, v1, v2, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.pageParams;
            v2 = v1&&v1.accNumber;
            return v2;
        },
        []
    ],
};