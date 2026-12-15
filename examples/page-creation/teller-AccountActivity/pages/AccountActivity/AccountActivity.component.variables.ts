export const variables = {
    stvActivity: {
        _id: "wm-stvActivity-wm.Variable-1765270000001",
        name: "stvActivity",
        owner: "Page",
        category: "wm.Variable",
        dataBinding: [],
        dataSet: [],
        type: "entry",
        isList: true,
        twoWayBinding: false,
        saveInPhonegap: false
    },
    svActivity: {
        _id: "wm-svActivity-wm.CrudVariable-1765270000002",
        name: "svActivity",
        owner: "Page",
        category: "wm.CrudVariable",
        type: "com.teller.teller_db.TransactionHistory",
        service: "teller_db",
        operation: "TransactionHistory",
        operationId: "TransactionHistory",
        crudOperationId: "teller_db.TransactionHistoryController",
        operationType: "list",
        serviceType: "OpenAPIService",
        dataSet: [],
        isList: true,
        maxResults: 100,
        onBeforeDatasetReady: "svActivityonBeforeDatasetReady(variable, data, options)",
        onSuccess: "svActivityonSuccess(variable, data, options)",
        onError: "svActivityonError(variable, data, options)",
        startUpdate: true,
        autoUpdate: false,
        inFlightBehavior: "executeLast",
        transformationRequired: false,
        saveInPhonegap: false,
        controller: "TransactionHistory",
        dataBinding: {}
    }
}

export const getVariables = () => JSON.parse(JSON.stringify(variables))
