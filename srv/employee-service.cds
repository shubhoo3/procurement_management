namespace sap.enterprise.procurement.srv;

using { sap.enterprise.procurement.master.product as prod } from '../db/schema/product';
using { sap.enterprise.procurement.transaction.procurement as proc } from '../db/schema/procurement';

service EmployeeService {
    @readonly
    entity AvailableProducts as projection on prod.Products {
        key ID, productSku, name, description, basePrice, category
    } where isActive = true;

    entity MyPurchaseRequests as projection on proc.PurchaseRequests {
        *,
        items : redirected to MyPurchaseRequestItems
    };
    
    entity MyPurchaseRequestItems as projection on proc.PurchaseRequestItems;
}