// Inside initScript(Page, App, Utils) of a page script.
// API verified in @wm/http (get → body; post/put/patch/delete/send → full response); not part of the validation run.
Page.loadRates = async function() {
    var http = App.getDependency('HttpService');
    try {
        var rates = await http.get('services/ratesService/rates?currency=USD');    // relative → apiUrl + XSRF + onBeforeServiceCall
        Page.Variables.stvRates.dataSet = rates;                                   // bind widgets to the model variable
    } catch (e) {
        App.Actions.appNotification.invoke({ message: 'Rates unavailable', class: 'Error' });
    }
};

Page.saveNote = function(note) {
    var http = App.getDependency('HttpService');
    return http.post('services/notesService/notes', note).then(function(response) {
        return response.body;
    });
};
