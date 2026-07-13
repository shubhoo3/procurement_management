sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (Controller, Fragment, MessageBox, MessageToast) {
    "use strict";

    return Controller.extend("procurementrequests.controller.ObjectPage", {
        onInit: function () {
            var oRouter = this.getOwnerComponent().getRouter();
            oRouter.getRoute("RouteObjectPage").attachPatternMatched(this._onObjectMatched, this);
        },

        _onObjectMatched: function (oEvent) {
            var sID = oEvent.getParameter("arguments").requestID;
            this.getView().bindElement({
                path: "/PurchaseRequests(" + sID + ")",
                parameters: { "$expand": "items" }
            });
        },

        onApprovePress: function () {
            this._sCurrentAction = "approveRequest";
            this._openWorkflowDialog();
        },

        onRejectPress: function () {
            this._sCurrentAction = "rejectRequest";
            this._openWorkflowDialog();
        },

        _openWorkflowDialog: function () {
            var oView = this.getView();
            if (!this._pDialog) {
                this._pDialog = Fragment.load({
                    id: oView.getId(),
                    name: "procurementrequests.fragment.ApprovalDialog",
                    controller: this
                }).then(function (oDialog) {
                    oView.addDependent(oDialog);
                    return oDialog;
                });
            }
            this._pDialog.then(function (oDialog) {
                oView.byId("dialogComments").setValue("");
                oDialog.open();
            });
        },

        onConfirmWorkflowAction: function () {
            var oView = this.getView();
            var sComments = oView.byId("dialogComments").getValue();
            
            if (!sComments || sComments.trim().length === 0) {
                MessageBox.error("You must submit comments to execute this state workflow.");
                return;
            }

            var oBindingContext = oView.getBindingContext();
            // Create bound operation context path directly targeting the backend CAP action
            var oActionOData = oView.getModel().bindContext(this._sCurrentAction + "(...)", oBindingContext);
            
            oActionOData.setParameter("comments", sComments);
            
            oView.setBusy(true);
            this.onCloseDialog();

            oActionOData.execute().then(function () {
                oView.setBusy(false);
                MessageToast.show("Workflow transaction completed successfully!");
                oBindingContext.refresh(); // Automatically pull re-calculated status and logs back to screen
            }).catch(function (oError) {
                oView.setBusy(false);
                MessageBox.error("Action Rejected: " + oError.getMessage());
            });
        },

        onCloseDialog: function () {
            this.byId("approvalDialog").close();
        },

        onNavBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteView1", {}, true);
        }
    });
});