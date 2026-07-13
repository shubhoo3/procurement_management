namespace sap.enterprise.procurement.srv;

using { sap.enterprise.procurement.master.vendor as vend } from '../db/schema/vendor';
using { sap.enterprise.procurement.transaction.procurement as proc } from '../db/schema/procurement';
using { sap.enterprise.procurement.master.employee as emp } from '../db/schema/employee';

@requires: 'authenticated-user'
service ProcurementService {

    entity ManagedVendors as projection on vend.Vendors;
    @readonly entity CorporateDepartments as projection on emp.Departments;
    @readonly entity CorporateEmployees as projection on emp.Employees;

    @odata.draft.enabled
    @restrict: [
        { 
            grant: ['READ', 'CREATE', 'UPDATE'], 
            to: 'Employee', 
            where: 'createdBy = $user' 
        },
        { 
            grant: '*', 
            to: 'ProcurementManager' 
        }
    ]
    entity PurchaseRequests as projection on proc.PurchaseRequests {
        *,
        items : redirected to PurchaseRequestItems
    } actions {
        // Bound Actions: Executed against a specific Purchase Request instance
        @requires: 'ProcurementManager'
        action approveRequest(comments : String(1000)) returns PurchaseRequests;
        @requires: 'ProcurementManager'
        action rejectRequest(comments : String(1000))  returns PurchaseRequests;
    };
    
    entity PurchaseRequestItems as projection on proc.PurchaseRequestItems;
    entity PurchaseOrders as projection on proc.PurchaseOrders;


    // Unbound Function: Read-only global analytical calculations
    function getVendorPerformance(vendorId : UUID) returns Decimal(3,2);
}