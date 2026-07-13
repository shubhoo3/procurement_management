namespace sap.enterprise.procurement.master.product;

using { cuid, managed } from '@sap/cds/common';
using { sap.enterprise.procurement.common.MonetaryAmount } from './common';

entity Categories : cuid {
    code        : String(10) @assert.unique;
    name        : String(100);
    description : String(255);
}

entity Products : cuid, managed {
    productSku  : String(30) @assert.unique;
    name        : String(100);
    description : String(255);
    category    : Association to Categories;
    basePrice   : MonetaryAmount;
    isServices  : Boolean default false;
    isActive    : Boolean default true;
}