export const expressionData = {
    "Variables.stvFeedback.dataSet": [function(_plus, _minus, _isDef, getPPVal, _ppc, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.Variables;
            v2 = v1&&v1.stvFeedback;
            v3 = v2&&v2.dataSet;
            return v3;
        },
        []
    ],
    "Variables.stvFeedback": [function(_plus, _minus, _isDef, getPPVal, _ppc, _ctx, locals) {
            "use strict";
            var v0, v1, v2, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.Variables;
            v2 = v1&&v1.stvFeedback;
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
    "'Thanks ' + Variables.stvFeedback.dataSet.email + ', we received your feedback.'": [function(_plus, _minus, _isDef, getPPVal, _ppc, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, v5, v6, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.Variables;
            v2 = v1&&v1.stvFeedback;
            v3 = v2&&v2.dataSet;
            v4 = v3&&v3.email;
            v5 = _plus("Thanks ",v4);
            v6 = _plus(v5,"\u002c we received your feedback\u002e");
            return v6;
        },
        []
    ],
    "feedbackFormSubmit($event, widget, $formData)": [function(_plus, _minus, _isDef, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, v5, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.$event;
            v2 = ctx&&ctx.widget;
            v3 = ctx&&ctx.$formData;
            v4 = ctx&&ctx.feedbackFormSubmit;
            v5 = v4&&v4.bind(_ctx)(v1,v2,v3);
            return v5;
        },
        []
    ],
    "Widgets.thanksDialog.close()": [function(_plus, _minus, _isDef, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.Widgets;
            v2 = v1&&v1.thanksDialog;
            v3 = v2&&v2.close;
            v4 = v3&&v3.bind(v2)();
            return v4;
        },
        []
    ],
};