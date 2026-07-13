namespace sap.enterprise.procurement.srv;

using { sap.enterprise.procurement.master.employee as emp } from '../db/schema/employee';
using { sap.enterprise.procurement.master.product as prod } from '../db/schema/product';

service AdminService {
    entity CorporateDepartments as projection on emp.Departments;
    entity CorporateEmployees as projection on emp.Employees;
    entity BusinessRoles as projection on emp.BusinessRoles;
    entity ProductCatalog as projection on prod.Products;
    entity ProductCategories as projection on prod.Categories;
}