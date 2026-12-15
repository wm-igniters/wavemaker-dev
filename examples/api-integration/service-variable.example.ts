// Page-level service variable for the operation above (add inside `export const variables = { … }`)
svRecentTx: {
    _id: "wm-svRecentTx-wm.ServiceVariable-1765290000001",
    name: "svRecentTx",
    owner: "Page",
    category: "wm.ServiceVariable",
    dataBinding: [
        { target: "accountNumber", value: "bind:pageParams.accNumber", type: "integer" },
        { target: "size", value: "20", type: "string" }
    ],
    type: "com.teller.teller_db.TransactionHistory",
    service: "teller_db",
    operation: "teller_db_TransactionHistoryController_findRecentTransactions",
    operationId: "teller_db_TransactionHistoryController_findRecentTransactions",
    operationType: "get",
    serviceType: "OpenAPIService",
    dataSet: [],
    isList: true,
    maxResults: 20,
    onSuccess: "svRecentTxonSuccess(variable, data, options)",
    startUpdate: true,
    autoUpdate: true,
    inFlightBehavior: "executeLast",
    transformationRequired: false,
    saveInPhonegap: false,
    controller: "TransactionHistory"
}
