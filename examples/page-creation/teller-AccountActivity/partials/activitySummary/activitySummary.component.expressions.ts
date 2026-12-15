export const expressionData = {
    "\"Showing \" + (pageParams.accNumber ? \"account \" + pageParams.accNumber : \"all accounts\")": [function(_plus, _minus, _isDef, getPPVal, _ppc, _ctx, locals) {
            "use strict";
            var v0, v1, v2, v3, v4, v5, v6, v7, ctx;
            v0 = Object.assign({}, locals);
            Object.setPrototypeOf(v0, _ctx);
            ctx = v0;
            v1 = ctx&&ctx.pageParams;
            v2 = v1&&v1.accNumber;
            if(v2){ v4=ctx&&ctx.pageParams;v5=v4&&v4.accNumber;v6=_plus("account ",v5) ;v3=v6; }else{  ;v3="all accounts"; };
            v7 = _plus("Showing ",v3);
            return v7;
        },
        []
    ],
};