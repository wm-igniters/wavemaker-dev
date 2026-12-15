export const variables = {
    stvFeedback: {
        _id: "wm-stvFeedback-wm.Variable-1765280000001",
        name: "stvFeedback",
        owner: "Page",
        category: "wm.Variable",
        dataBinding: [],
        dataSet: {
            email: "",
            rating: "",
            message: ""
        },
        type: "entry",
        isList: false,
        twoWayBinding: false,
        saveInPhonegap: false
    }
}

export const getVariables = () => JSON.parse(JSON.stringify(variables))
