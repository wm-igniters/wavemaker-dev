export const initScript = (Page, App, Utils) => {
    /*
     * Use App.getDependency for Dependency Injection
     * eg: var DialogService = App.getDependency('DialogService');
     */

    /* perform any action on widgets/variables within this block */
    Page.onReady = function() {
        /*
         * variables can be accessed through 'Page.Variables' property here
         * e.g. to get dataSet in a staticVariable named 'loggedInUser' use following script
         * Page.Variables.loggedInUser.getData()
         *
         * widgets can be accessed through 'Page.Widgets' property here
         * e.g. to get value of text widget named 'username' use following script
         * 'Page.Widgets.username.datavalue'
         */
    };


    /* Form submit: ($event, widget, $formData). The form has no datasource, so nothing is sent to a
     * service; we keep the data in a page model variable and confirm with a dialog. */
    Page.feedbackFormSubmit = function($event, widget, $formData) {
        Page.Variables.stvFeedback.dataSet = Object.assign({}, $formData);
        Page.Widgets.thanksDialog.open();
        widget.reset();
    };

}
