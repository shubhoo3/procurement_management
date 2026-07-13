namespace sap.enterprise.procurement.master.employee;

using { cuid, managed } from '@sap/cds/common';  
using { sap.enterprise.procurement.common.EmailAddress, sap.enterprise.procurement.common.PhoneNumber } from './common';

entity Departments : cuid, managed {
   code        : String(10) @assert.unique;
    name        : String(100);
    description : String(255);
    head        : Association to Employees; /* Association represents a loose, independent relationship between two standalone entities. */
};

entity Employees: cuid, managed{
    employeeId   : String(10) @assert.unique;
    firstName     : String(100);
    lastName      : String(100);
    email         : EmailAddress;
    phone         : PhoneNumber;
    department    : Association to Departments;
    manager       : Association to Employees;
    role          : Association to BusinessRoles;
}

entity BusinessRoles: cuid, managed{
    roleId        : String(10) @assert.unique;
    roleName      : String(100);
    description   : String(255);
}

