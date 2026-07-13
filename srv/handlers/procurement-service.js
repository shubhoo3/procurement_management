import cds from '@sap/cds';

export default class ProcurementHandler {
    constructor(serviceInstance) {
        this.srv = serviceInstance;
        const { PurchaseRequests, PurchaseOrders } = serviceInstance.entities;
        this.PurchaseRequests = PurchaseRequests;
        this.PurchaseOrders = PurchaseOrders;
    }

    registerEvents() {
        // Intercept header changes before writing to database
        this.srv.before(['CREATE', 'UPDATE'], 'PurchaseRequests', this.validatePurchaseRequest.bind(this));
        this.srv.before(['CREATE'], 'PurchaseOrders', this.validateVendorCompliance.bind(this));

        // Intercept sub-level state changes (e.g. submitting a draft)
        this.srv.before('SAVE', 'PurchaseRequests', this.enforceBudgetCeiling.bind(this));

        // Register implementation handlers for our custom bound actions
        this.srv.on('approveRequest', 'PurchaseRequests', this.executeApproval.bind(this));
        this.srv.on('rejectRequest', 'PurchaseRequests', this.executeRejection.bind(this));

        // Register implementation handler for the unbound analytical function
        this.srv.on('getVendorPerformance', this.calculateVendorPerformance.bind(this));

        // Draft Lifecycle Interceptions
        this.srv.before('NEW', 'PurchaseRequests', this.setDraftDefaults.bind(this));
        this.srv.before('SAVE', 'PurchaseRequests', this.enforceStrictFinalValidations.bind(this));
    }


    /**
     * Hook: NEW (Runs when a user hits "Create" but before any data is saved)
     * Used to seed default values into the draft document header.
     */
    async setDraftDefaults(req) {
        if (!req.data.lifecycleStatus) {
            req.data.lifecycleStatus = 'DRAFT';
        }
        if (!req.data.currency_code) {
            req.data.currency_code = 'USD'; // Enforce corporate default currency
        }
    }

    async enforceStrictFinalValidations(req) {
        const tx = cds.tx(req);

        // Read the incoming draft data along with its composition lines
        const draftData = req.data;

        // 1. Structural Check: Ensure a Purchase Request isn't empty
        const items = await tx.run(
            SELECT.from(this.PurchaseRequestItems)
                .where({ id_ID: draftData.ID }) // Under the hood, drafts track parent links via id_ID
        );

        if (!items || items.length === 0) {
            return req.error(400, 'Transactional Integrity Exception: You cannot activate a Purchase Request without adding at least one line item.');
        }

        // 2. State Guard: Ensure status is reset from 'DRAFT' to 'SUBMITTED' upon activation
        req.data.lifecycleStatus = 'SUBMITTED';
    }

    async validatePurchaseRequest(req) {
        const payload = req.data;
        if (!payload.title || payload.title.trim().length < 5) {
            return req.error(400, 'A descriptive title of at least 5 characters is mandatory.', 'title');
        }
    }

    /**
     * Cross-Entity Business Rule: Enforce Budget Ceiling Limits
     */
    async enforceBudgetCeiling(req) {
        const payload = req.data;
        if (!payload.ID) return;

        // 1. Calculate the total cost of all line items within this incoming request
        const tx = cds.tx(req);
        const aggregatedResult = await tx.run(
            SELECT.from(this.srv.entities.PurchaseRequestItems)
                .columns('sum(netAmount) as totalCost')
                .where({ parent_ID: payload.ID })
        );

        const totalPrCost = aggregatedResult[0]?.totalCost || 0;
        if (totalPrCost === 0) return; // Skip if no monetary items exist yet

        // 2. Fetch the department code linked to this purchase request
        const prHeader = await tx.run(
            SELECT.one.from(this.PurchaseRequests).columns('department_ID').where({ ID: payload.ID })
        );
        const deptId = prHeader?.department_ID || payload.department_ID;
        if (!deptId) return;

        // 3. Cross-Entity Lookup: Fetch budget parameters managed by the Finance schema
        const currentYear = new Date().getFullYear();
        const BudgetEntity = 'sap.enterprise.procurement.transaction.finance.Budgets';

        const budgetRecord = await tx.run(
            SELECT.one.from(BudgetEntity).where({
                department_ID: deptId,
                fiscalYear: currentYear
            })
        );

        if (!budgetRecord) {
            return req.error(400, 'Operational spending blocked: No approved budget profile found for this department for the active fiscal year.');
        }

        // 4. Calculate available funds
        const availableBudget = budgetRecord.allocatedAmount - budgetRecord.consumedAmount;
        if (totalPrCost > availableBudget) {
            return req.error(403, `Financial Exception: This request totals $${totalPrCost}, which exceeds your department's remaining available budget of $${availableBudget}.`);
        }
    }

    /**
     * Cross-Entity Business Rule: Verify Vendor Compliance Performance
     */
    async validateVendorCompliance(req) {
        const poData = req.data;
        if (!poData.vendor_ID) return;

        const tx = cds.tx(req);
        const VendorEntity = 'sap.enterprise.procurement.master.vendor.Vendors';

        // Fetch performance history metric columns directly from the Master Vendor database
        const vendor = await tx.run(
            SELECT.one.from(VendorEntity).where({ ID: poData.vendor_ID })
        );

        if (!vendor) {
            return req.error(404, 'The assigned vendor record does not exist within our master directory.');
        }

        if (vendor.status !== 'ACTIVE') {
            return req.error(403, `Sourcing Exception: Purchasing blocked. ${vendor.companyName} is currently flagged as ${vendor.status}.`);
        }

        // Enforce the automated quality floor restriction
        if (Number(vendor.rating) < Number(vendor.minRatingAllowed)) {
            return req.error(403, `Compliance Exception: Assignment rejected. ${vendor.companyName} has a quality rating of ${vendor.rating}, which falls below your company's mandated procurement floor of ${vendor.minRatingAllowed}.`);
        }
    }

    /**
     * Action Implementation: Approve Request
     */

    async executeApproval(req) {
        // Bound actions automatically receive the target instance primary key inside req.params
        const [prId] = req.params;
        const { comments } = req.data;
        const tx = cds.tx(req);

        // 1. Fetch the target document's current state
        const request = await tx.run(
            SELECT.one.from(this.PurchaseRequests).where({ ID: prId })
        );

        if (!request) return req.error(404, 'Workflow routing error: Target Purchase Request not found.');

        // Business Rule: A document must be in SUBMITTED or IN_REVIEW state to be approved
        if (request.lifecycleStatus !== 'SUBMITTED' && request.lifecycleStatus !== 'IN_REVIEW') {
            return req.error(400, `Workflow Exception: Cannot approve a document that is currently in status: ${request.lifecycleStatus}`);
        }

        // 2. Persist the change historical audit entry
        const HistoryEntity = 'sap.enterprise.procurement.transaction.procurement.ApprovalHistory';
        await tx.run(
            INSERT.into(HistoryEntity).entries({
                request_ID: prId,
                approver_ID: req.user.id || 'SYSTEM_MGR',
                actionResult: 'APPROVED',
                comments: comments || 'Approved via Procurement Workspace.'
            })
        );

        // 3. Update the state machine property on the header record
        await tx.run(
            UPDATE(this.PurchaseRequests)
                .set({ lifecycleStatus: 'APPROVED' })
                .where({ ID: prId })
        );

        // 4. Return the fully refreshed entity record back to the OData pipeline
        return tx.run(SELECT.one.from(this.PurchaseRequests).where({ ID: prId }));
    }

    /**
     * Action Implementation: Reject Request
     */
    async executeRejection(req) {
        const [prId] = req.params;
        const { comments } = req.data;
        const tx = cds.tx(req);

        if (!comments || comments.trim().length === 0) {
            return req.error(400, 'Compliance Policy: Explicit text comments are mandatory for document rejections.', 'comments');
        }

        const request = await tx.run(SELECT.one.from(this.PurchaseRequests).where({ ID: prId }));
        if (!request) return req.error(404, 'Target Purchase Request not found.');

        // Update workflow audit tracking trails
        const HistoryEntity = 'sap.enterprise.procurement.transaction.procurement.ApprovalHistory';
        await tx.run(INSERT.into(HistoryEntity).entries({
            request_ID: prId,
            approver_ID: req.user.id || 'SYSTEM_MGR',
            actionResult: 'REJECTED',
            comments: comments
        }));

        await tx.run(
            UPDATE(this.PurchaseRequests).set({ lifecycleStatus: 'REJECTED' }).where({ ID: prId })
        );

        return tx.run(SELECT.one.from(this.PurchaseRequests).where({ ID: prId }));
    }

    /**
     * Function Implementation: Analytical Read-Only Vendor Rating Calculation
     */
    async calculateVendorPerformance(req) {
        const { vendorId } = req.data;
        const tx = cds.tx(req);

        const VendorEntity = 'sap.enterprise.procurement.master.vendor.Vendors';
        const vendorRecord = await tx.run(SELECT.one.from(VendorEntity).where({ ID: vendorId }));

        if (!vendorRecord) return req.error(404, 'Vendor reference target not resolved.');

        // Return raw master metric score (In real scenarios, this queries invoices and delivery delays)
        return vendorRecord.rating;
    }



    async executeApproval(req) {
        const [prId] = req.params;
        const { comments } = req.data;
        const tx = cds.tx(req);

        // Runtime Security Inspection
        const userObj = req.user;
        console.log(`User ID: ${userObj.id}`); // e.g., "alice@enterprise.com"
        console.log(`Is Manager? ${userObj.is('ProcurementManager')}`); // Returns true/false

        
        if (userObj.id === 'system.anonymous') {
            return req.error(403, 'Security Policy Violation: Anonymous technical calls are forbidden.');
        }

        const request = await tx.run(SELECT.one.from(this.PurchaseRequests).where({ ID: prId }));
        if (!request) return req.error(404, 'Target Purchase Request not found.');

        if (request.lifecycleStatus !== 'SUBMITTED' && request.lifecycleStatus !== 'IN_REVIEW') {
            return req.error(400, `Workflow Exception: Document status invalid for approval.`);
        }

        const HistoryEntity = 'sap.enterprise.procurement.transaction.procurement.ApprovalHistory';
        await tx.run(
            INSERT.into(HistoryEntity).entries({
                request_ID: prId,
                approver_ID: userObj.id, // Securely capture the authenticated identity
                actionResult: 'APPROVED',
                comments: comments || 'Approved via Procurement Workspace.'
            })
        );

        await tx.run(UPDATE(this.PurchaseRequests).set({ lifecycleStatus: 'APPROVED' }).where({ ID: prId }));
        return tx.run(SELECT.one.from(this.PurchaseRequests).where({ ID: prId }));
    }


}
