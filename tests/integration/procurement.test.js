import cds from '@sap/cds';

describe('Procurement Service: End-to-End Integration Suite', () => {
    // Spin up an in-memory test environment, deploy schemas, and seed mock CSV data
    const { GET, POST } = cds.test('.', '--project', 'procurement-management');

    /**
     * Test Case 1: Custom Imperative Validations
     */
    it('Should block creating a Purchase Request if the title is under 5 characters', async () => {
        try {
            // Attempt to submit an invalid document layout as Alice
            await POST('/odata/v4/procurement/PurchaseRequests', {
                title: 'Abc', // Triggers validation failure (< 5 chars)
                lifecycleStatus: 'DRAFT'
            }, {
                auth: { username: 'alice', password: '' }
            });
            
            throw new Error('Test Failure: The service accepted an invalid title length.');
        } catch (error) {
            // Assert: Expect an OData validation exception
            expect(error.statusCode).toBe(400);
            expect(error.message).toContain('A descriptive title of at least 5 characters is mandatory.');
        }
    });

    /**
     * Test Case 2: Role-Based Access Control (RBAC) Security Boundaries
     */
    it('Should block an Employee from triggering a Manager approval action', async () => {
        try {
            // Alice is an 'Employee' and shouldn't be allowed to hit bound manager actions
            await POST('/odata/v4/procurement/PurchaseRequests(330386ab-d055-46bb-9df2-47da702f2001)/approveRequest', 
            { comments: 'Bypassing authorization check' },
            { auth: { username: 'alice', password: '' } });

            throw new Error('Test Failure: An employee successfully bypassed action security checks.');
        } catch (error) {
            // Assert: Expect a 403 Forbidden response code back from CAP's security edge
            expect(error.statusCode).toBe(403);
        }
    });
});