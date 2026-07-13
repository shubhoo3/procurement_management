namespace sap.enterprise.procurement.common;

using { Currency, Country, managed, cuid } from '@sap/cds/common';

/** 
 * Reusable Enterprise Data Types 
 */
type BusinessKey  : String(30);
type Description  : String(255);
type LongText     : String(1000);
type EmailAddress : String(255) @assert.format: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$';
type PhoneNumber  : String(30);

/**
 * High-precision currency amount following standard financial schema patterns
 */
type MonetaryAmount : Decimal(15, 2);

/**
 * Standard quantity type allowing precision for partial/fractional deliveries
 */
type ItemQuantity : Decimal(12, 3);

/**
 * Lifecycle Status Enums for Workflow Tracking
 */
type ApprovalStatus : String(20) enum {
    Draft      = 'DRAFT';
    Submitted  = 'SUBMITTED';
    InReview   = 'IN_REVIEW';
    Approved   = 'APPROVED';
    Rejected   = 'REJECTED';
    Canceled   = 'CANCELED';
};

type OrderStatus : String(20) enum {
    New        = 'NEW';
    Confirmed  = 'CONFIRMED';
    Delivered  = 'DELIVERED';
    Invoiced   = 'INVOICED';
    Paid       = 'PAID';
    Closed     = 'CLOSED';
};



/**
 * Reusable layout linking an amount with its currency descriptor
 */
aspect FinancialAmount {
    grossAmount : MonetaryAmount;
    netAmount   : MonetaryAmount;
    taxAmount   : MonetaryAmount;
    currency    : Currency;
}

/**
 * Change-tracking extension for entities requiring non-repudiation audit trails
 */
aspect CriticalAudit : managed {
    criticalityReason : LongText;
    ipAddress         : String(45); // Support for IPv6 addresses
}