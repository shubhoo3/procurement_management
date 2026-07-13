sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator"
], function (Controller, Filter, FilterOperator) {
    "use strict";

    return Controller.extend("procurementrequests.controller.View1", {
        onSearch: function () {
            var sQuery = this.byId("searchPRNumber").getValue();
            var oTable = this.byId("tablePR");
            var oBinding = oTable.getBinding("items");
            var aFilters = [];

            if (sQuery && sQuery.length > 0) {
                aFilters.push(new Filter("prNumber", FilterOperator.Contains, sQuery));
            }
            oBinding.filter(aFilters);
        },

        onItemPress: function (oEvent) {
            var oItem = oEvent.getSource();
            var oCtx = oItem.getBindingContext();
            var sID = oCtx.getProperty("ID");
            
            this.getOwnerComponent().getRouter().navTo("RouteObjectPage", {
                requestID: sID
            });
        }
    });
});