namespace sap.enterprise.procurement.master.vendor;

using { cuid, managed } from '@sap/cds/common';

entity Vendors : cuid, managed {
    vendorNumber : String(20) @assert.unique;
    companyName  : String(100);
    taxId        : String(30);
    status       : String(20) enum {
        Active     = 'ACTIVE';
        Suspended  = 'SUSPENDED';
        Blacklisted = 'BLACKLISTED';
    } default 'ACTIVE';
    rating       : Decimal(3, 2) @assert.range: [0.00, 5.00];
    minRatingAllowed : Decimal(3,2) default 3.00;
    paymentTerms : String(10) default 'NET30'; // e.g., NET30, NET60, DUE_ON_RECEIPT
}