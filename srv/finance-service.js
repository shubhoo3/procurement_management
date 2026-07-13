import FinanceHandler from './handlers/finance-service.js';

export default async function () {
    const handler = new FinanceHandler(this);
    handler.registerEvents();
}