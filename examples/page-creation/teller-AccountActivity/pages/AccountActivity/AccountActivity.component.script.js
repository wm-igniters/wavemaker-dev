export const initScript = (Page, App, Utils) => {
    /*
     * Use App.getDependency for Dependency Injection
     * eg: var DialogService = App.getDependency('DialogService');
     */

    /* perform any action on widgets/variables within this block */
    Page.onReady = function() {
        // svActivity has startUpdate=true, so it is already invoked by the runtime; nothing to do here.
    };

    /* Button click: re-run the list query. invoke() returns a Promise. */
    Page.refreshBtnClick = function($event, widget) {
        Page.Variables.svActivity.invoke();
    };

    /* Variable event: runs before the response is stored in dataSet. Return the value to store.
     * For a Spring Page response the runtime passes response.content (an array); for any other
     * shape it passes the raw object - so guard for both. */
    Page.svActivityonBeforeDatasetReady = function(variable, data, options) {
        var rows = Array.isArray(data) ? data : ((data && data.content) || []);
        return rows.map(function(item) {
            return Object.assign({}, item, {
                transactionType: (item.transactionType || '').toUpperCase()
            });
        });
    };

    /* Variable event: dataSet is already updated here. */
    Page.svActivityonSuccess = function(variable, data, options) {
        var accNumber = Page.pageParams.accNumber;
        Page.Variables.stvActivity.dataSet = accNumber ?
            data.filter(function(t) { return String(t.accountNumber) === String(accNumber); }) :
            data;
    };

    /* Variable event: defining onError suppresses the default appNotification toast for this variable. */
    Page.svActivityonError = function(variable, data, options) {
        Page.Variables.stvActivity.dataSet = [];
        App.Actions.appNotification.invoke({
            message: 'Could not load account activity',
            class: 'Error'
        });
    };

    /* Table row selection: (event, widget, row) */
    Page.activityTableRowselect = function($event, widget, row) {
        App.Actions.appNotification.invoke({
            message: 'Transaction of ' + row.amount + ' selected',
            class: 'Info'
        });
    };


    /* Used by the plain Angular <app-sparkline> component: Angular [bindings] evaluate on the page instance. */
    Page.sparkValues = function() {
        return (Page.Variables.stvActivity.dataSet || []).map(function(t) { return Number(t.amount) || 0; });
    };

    Page.onSparkPick = function(count) {
        App.Actions.appNotification.invoke({ message: count + ' points in sparkline', class: 'Info' });
    };

}
