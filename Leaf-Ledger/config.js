// leaf-ledger/config.js
const ledgerModeEnv = process.env.LEDGER_MODE ? process.env.LEDGER_MODE.toLowerCase() : 'session';

let config = {};

if (ledgerModeEnv === 'sale') {
    config = {
        mode: 'sale',
        entity: 'sale',
        entityPlural: 'sales',
        dbTable: 'session_log',
        // Shared HTML files for both modes
        htmlList: 'sessions.html',
        htmlAdd: 'add-session.html',
        htmlEdit: 'edit-session.html',
        apiBase: '/api/sales',
        logActionMessage: 'Sale recorded',
        inventoryHistoryType: 'sold',
        pageTitleManage: 'Sales',
        pageTitleAdd: 'Add New Sale',
        pageTitleEdit: 'Edit Sale',

        fieldToDbColumnMap: {
            id: 'id',
            inventoryId: 'inventory_id',
            strainId: 'strain_id',
            dateTime: 'date_time',
            amount: 'amount_used',
            paymentMethod: 'method',
            salePrice: 'duration_minutes',
            customerInfo: 'effects',
            saleNotes: 'notes'
        },
        dbColumnsForInsert: ['inventory_id', 'strain_id', 'date_time', 'amount_used', 'unit', 'method', 'effects', 'duration_minutes', 'notes']
    };
} else {
    config = {
        mode: 'session',
        entity: 'session',
        entityPlural: 'sessions',
        dbTable: 'session_log',
        htmlList: 'sessions.html',
        htmlAdd: 'add-session.html',
        htmlEdit: 'edit-session.html',
        apiBase: '/api/sessions',
        logActionMessage: 'Session logged',
        inventoryHistoryType: 'consumed',
        pageTitleManage: 'Sessions',
        pageTitleAdd: 'Add New Session',
        pageTitleEdit: 'Edit Session',

        fieldToDbColumnMap: {
            id: 'id',
            inventoryId: 'inventory_id',
            strainId: 'strain_id',
            dateTime: 'date_time',
            amount: 'amount_used',
            method: 'method',
            duration: 'duration_minutes',
            effects: 'effects',
            notes: 'notes'
        },
        dbColumnsForInsert: ['inventory_id', 'strain_id', 'date_time', 'amount_used', 'unit', 'method', 'effects', 'duration_minutes', 'notes']
    };
}

console.log(` Ledger Mode Initialized: ${config.mode.toUpperCase()}`);
module.exports = config;
