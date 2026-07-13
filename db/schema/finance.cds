namespace sap.enterprise.procurement.transaction.finance;

using { cuid, managed } from '@sap/cds/common';
using { sap.enterprise.procurement.common.MonetaryAmount, sap.enterprise.procurement.common.FinancialAmount } from './common';
using { sap.enterprise.procurement.master.employee.Departments } from './employee';
using { sap.enterprise.procurement.master.vendor.Vendors } from './vendor';
using { sap.enterprise.procurement.transaction.procurement.PurchaseOrders } from './procurement';

entity Budgets : cuid, managed {
    fiscalYear      : Integer;
    department      : Association to Departments;
    allocatedAmount : MonetaryAmount;
    consumedAmount  : MonetaryAmount default 0.00;
    remainingBudget : MonetaryAmount; 
}

entity Invoices : cuid, managed, FinancialAmount {
    invoiceNumber : String(50) @assert.unique;
    purchaseOrder : Association to PurchaseOrders;
    vendor        : Association to Vendors;
    status        : String(20) enum {
        New       = 'NEW';
        Approved  = 'APPROVED';
        Rejected  = 'REJECTED';
        Paid      = 'PAID';
    } default 'NEW';
}

entity Payments : cuid, managed {
    paymentReference : String(50) @assert.unique;
    invoice          : Association to Invoices;
    paymentDate      : Date;
    amountPaid       : MonetaryAmount;
    paymentMethod    : String(20) enum {
        BankTransfer = 'BANK_TRANSFER';
        CreditCard   = 'CREDIT_CARD';
        Check        = 'CHECK';
    } default 'BANK_TRANSFER';
}