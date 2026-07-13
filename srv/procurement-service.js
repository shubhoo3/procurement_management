import ProcurementHandler from './handlers/procurement-service.js';

export default async function () {
    const handler = new ProcurementHandler(this);
    handler.registerEvents();
}