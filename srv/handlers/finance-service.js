import cds from '@sap/cds';

export default class FinanceHandler {
    constructor(serviceInstance) {
        this.srv = serviceInstance;
        const { VendorInvoices, PaymentsProcessed } = serviceInstance.entities;
        this.VendorInvoices = VendorInvoices;
        this.PaymentsProcessed = PaymentsProcessed;
    }

    registerEvents() {
        this.srv.before('CREATE', 'VendorInvoices', this.preventInvoiceOverbilling.bind(this));
        this.srv.before('CREATE', 'PaymentsProcessed', this.verifyInvoiceApprovalBeforePayment.bind(this));

        // Register implementation handler for the unbound analytical function
        this.srv.on('departmentBudgetRemaining', this.calculateRemainingBudget.bind(this));
    }

    /**
     * Business Rule: Invoice totals must not exceed the originating Purchase Order amount
     */
    async preventInvoiceOverbilling(req) {
        const invoice = req.data;
        if (!invoice.purchaseOrder_ID) return;

        const tx = cds.tx(req);
        const PoEntity = 'sap.enterprise.procurement.transaction.procurement.PurchaseOrders';

        const sourcePo = await tx.run(
            SELECT.one.from(PoEntity).where({ ID: invoice.purchaseOrder_ID })
        );

        if (!sourcePo) {
            return req.error(404, 'Invoice rejection: The referencing Purchase Order document could not be resolved.');
        }

        if (invoice.grossAmount > sourcePo.grossAmount) {
            return req.error(400, `Financial Exception: Over-billing detected. Invoice amount ($${invoice.grossAmount}) exceeds the authorized Purchase Order value ($${sourcePo.grossAmount}).`);
        }
    }

    /**
     * Business Rule: Prevent payment processing against unapproved invoices
     */
    async verifyInvoiceApprovalBeforePayment(req) {
        const payment = req.data;
        if (!payment.invoice_ID) return;

        const tx = cds.tx(req);
        const parentInvoice = await tx.run(
            SELECT.one.from(this.VendorInvoices).where({ ID: payment.invoice_ID })
        );

        if (!parentInvoice || parentInvoice.status !== 'APPROVED') {
            return req.error(403, 'Payment Blocked: Outbound funds cannot be processed against invoices that are not explicitly marked as APPROVED.');
        }
    }

    /**
     * Function Implementation: Dynamic Real-time Budget Calculation
     */
    async calculateRemainingBudget(req) {
        const { departmentId, fiscalYear } = req.data;
        const tx = cds.tx(req);

        const BudgetEntity = 'sap.enterprise.procurement.transaction.finance.Budgets';
        const budget = await tx.run(
            SELECT.one.from(BudgetEntity).where({
                department_ID: departmentId,
                fiscalYear: fiscalYear
            })
        );

        if (!budget) return 0.00;

        // Dynamic precision mathematical evaluation
        const remaining = Number(budget.allocatedAmount) - Number(budget.consumedAmount);
        return remaining;
    }
}
