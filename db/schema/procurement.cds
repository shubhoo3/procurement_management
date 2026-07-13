namespace sap.enterprise.procurement.transaction.procurement;

using { cuid, managed } from '@sap/cds/common';
using { sap.enterprise.procurement.common.ApprovalStatus, sap.enterprise.procurement.common.OrderStatus, sap.enterprise.procurement.common.MonetaryAmount, sap.enterprise.procurement.common.ItemQuantity, sap.enterprise.procurement.common.FinancialAmount, sap.enterprise.procurement.common.LongText } from './common';
using { sap.enterprise.procurement.master.employee.Employees, sap.enterprise.procurement.master.employee.Departments } from './employee';
using { sap.enterprise.procurement.master.vendor.Vendors } from './vendor';
using { sap.enterprise.procurement.master.product.Products } from './product';

/**
 * This pattern defines an immutable parent-child relationship. Unlike an association, a child row in a composition 
 * cannot exist independently. If a user deletes a PurchaseRequest, the CAP run-time automatically fires cascading delete 
 * statements to remove all linked PurchaseRequestItems and ApprovalHistory records from the database 
 * 
 */
entity PurchaseRequests : cuid, managed, FinancialAmount {
    prNumber        : String(30) @assert.unique;
    title           : String(100);
    lifecycleStatus : ApprovalStatus default 'DRAFT';
    requestedBy     : Association to Employees;
    department      : Association to Departments;
    items           : Composition of many PurchaseRequestItems on items.parent = $self;
    approvalSteps   : Composition of many ApprovalHistory on approvalSteps.request = $self;
}

entity PurchaseRequestItems : cuid, FinancialAmount {
    parent       : Association to PurchaseRequests;
    itemNumber   : Integer;
    product      : Association to Products;
    quantity     : ItemQuantity;
    unitPrice    : MonetaryAmount;
}

entity PurchaseOrders : cuid, managed, FinancialAmount {
    poNumber        : String(30) @assert.unique;
    lifecycleStatus : OrderStatus default 'NEW';
    purchaseRequest : Association to PurchaseRequests;
    vendor          : Association to Vendors;
    buyer           : Association to Employees;
    items           : Composition of many PurchaseOrderItems on items.parent = $self;
}

entity PurchaseOrderItems : cuid, FinancialAmount {
    parent       : Association to PurchaseOrders;
    itemNumber   : Integer;
    product      : Association to Products;
    quantity     : ItemQuantity;
    unitPrice    : MonetaryAmount;
    deliveryDate : Date;
}

entity ApprovalHistory : cuid, managed {
    request      : Association to PurchaseRequests;
    approver     : Association to Employees;
    actionResult : ApprovalStatus;
    comments     : LongText;
}

// Create indexing on high-traffic routing columns for fast searches
annotate PurchaseRequests with { prNumber @index };
annotate PurchaseOrders with { poNumber @index };