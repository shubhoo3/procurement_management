namespace sap.enterprise.procurement.srv;

using { sap.enterprise.procurement.transaction.finance as fin } from '../db/schema/finance';
using { sap.enterprise.procurement.transaction.procurement as proc } from '../db/schema/procurement';

service FinanceService {
    @readonly
    entity BudgetStatus as projection on fin.Budgets;

    entity VendorInvoices as projection on fin.Invoices {
        *,
        purchaseOrder : redirected to LinkedPurchaseOrders
    };

    @readonly
    entity LinkedPurchaseOrders as projection on proc.PurchaseOrders;

    entity PaymentsProcessed as projection on fin.Payments;

    function departmentBudgetRemaining(departmentId : UUID, fiscalYear : Integer) returns Decimal(15,2);
}