const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');
const { legacyPurchaseCents } = require("./ledger-math");
const dataDir = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.join(dataDir, 'leaf-ledger-db.sqlite');
const raw = new DatabaseSync(dbPath);
raw.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA trusted_schema = OFF;');
raw.exec(`
CREATE TABLE IF NOT EXISTS strains (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                type TEXT CHECK(type IN ('Indica', 'Sativa', 'Hybrid', 'Unknown')),
                thc_percent REAL DEFAULT 0,
                cbd_percent REAL DEFAULT 0,
                brand TEXT,
                batch_number TEXT,
                source TEXT,
                purchase_date TEXT,
                price_per_unit REAL,
                storage_location TEXT,
                favorite BOOLEAN DEFAULT 0
            );
CREATE TABLE IF NOT EXISTS inventory (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                strain_id INTEGER NOT NULL,
                original_quantity REAL NOT NULL,
                total_quantity REAL NOT NULL,
                current_quantity REAL NOT NULL,
                unit TEXT CHECK(unit IN ('grams', 'ml', 'piece', 'ounces', 'mg', 'kg', 'lb', 'liters', 'fl_oz')),
                low_stock_threshold REAL DEFAULT 0,
                paid_cents INTEGER CHECK(paid_cents IS NULL OR (typeof(paid_cents)='integer' AND paid_cents >= 0)),
                history TEXT,
                last_updated TEXT,
                FOREIGN KEY (strain_id) REFERENCES strains (id) ON DELETE CASCADE
            );
CREATE TABLE IF NOT EXISTS session_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                inventory_id INTEGER NOT NULL,
                strain_id INTEGER NOT NULL,
                date_time TEXT NOT NULL,
                amount_used REAL NOT NULL,
                unit TEXT NOT NULL,
                method TEXT,
                effects TEXT,
                duration_minutes INTEGER,
                notes TEXT,
                FOREIGN KEY (inventory_id) REFERENCES inventory (id) ON DELETE SET NULL,
                FOREIGN KEY (strain_id) REFERENCES strains (id) ON DELETE CASCADE
            );
`);
function migratePurchaseCosts() {
    const rows=raw.prepare(`SELECT i.id,i.total_quantity,s.price_per_unit FROM inventory i JOIN strains s ON s.id=i.strain_id WHERE i.paid_cents IS NULL AND s.price_per_unit IS NOT NULL`).all();
    const update=raw.prepare('UPDATE inventory SET paid_cents=? WHERE id=? AND paid_cents IS NULL');
    let count=0;
    for(const row of rows) {
        const paid=legacyPurchaseCents(row.price_per_unit,row.total_quantity);
        if(paid!==null)count+=Number(update.run(paid,row.id).changes);
    }
    return count;
}
const PURCHASE_COST_MIGRATION_VERSION=1;
if (raw.prepare('PRAGMA user_version').get().user_version<PURCHASE_COST_MIGRATION_VERSION || !raw.prepare('PRAGMA table_info(inventory)').all().some(c=>c.name==='paid_cents')) {
    const count=transaction(()=>{
        if(!raw.prepare('PRAGMA table_info(inventory)').all().some(c=>c.name==='paid_cents')) {
            raw.exec("ALTER TABLE inventory ADD COLUMN paid_cents INTEGER CHECK(paid_cents IS NULL OR (typeof(paid_cents)='integer' AND paid_cents >= 0))");
        }
        const migrated=migratePurchaseCosts();
        raw.exec(`PRAGMA user_version = ${PURCHASE_COST_MIGRATION_VERSION}`);
        return migrated;
    });
    if(count)console.log(`Carried forward stored purchase prices for ${count} inventory record(s).`);
}
function migrateUnitSchema() {
    const replacements=[['strains',/CHECK\s*\(\s*type\s+IN\s*\([^)]*\)\s*\)/i,"CHECK(type IN ('Indica', 'Sativa', 'Hybrid', 'Unknown'))",'Unknown'],['inventory',/CHECK\s*\(\s*unit\s+IN\s*\([^)]*\)\s*\)/i,"CHECK(unit IN ('grams', 'ml', 'piece', 'ounces', 'mg', 'kg', 'lb', 'liters', 'fl_oz'))",'lb']];
    const changes=replacements.filter(([table,, ,marker])=>!raw.prepare('SELECT sql FROM sqlite_schema WHERE name=?').get(table).sql.includes("'"+marker+"'"));
    if(!changes.length){if(raw.prepare('PRAGMA user_version').get().user_version<2)raw.exec('PRAGMA user_version=2');return;}
    const priorViolations=new Set(raw.prepare('PRAGMA foreign_key_check').all().map(r=>JSON.stringify(r)));
    const backupDir=path.join(dataDir,'backups');fs.mkdirSync(backupDir,{recursive:true});
    raw.prepare('VACUUM INTO ?').run(path.join(backupDir,`before-unit-upgrade-${Date.now()}-${require('node:crypto').randomUUID()}.sqlite`));
    raw.exec('PRAGMA foreign_keys=OFF');
    try {transaction(()=>{
        for(const [table,pattern,replacement] of changes){
            const sql=raw.prepare('SELECT sql FROM sqlite_schema WHERE name=?').get(table).sql;
            if(!pattern.test(sql))throw Error('Unrecognized schema for '+table);
            const next=table+'_unit_migration';
            const columns=raw.prepare(`PRAGMA table_info(${table})`).all().map(c=>'"'+c.name+'"').join(',');
            const sequence=raw.prepare('SELECT seq FROM sqlite_sequence WHERE name=?').get(table)?.seq;
            const extra=raw.prepare("SELECT sql FROM sqlite_schema WHERE tbl_name=? AND type IN ('index','trigger') AND sql IS NOT NULL").all(table);
            raw.exec(sql.replace(/^CREATE TABLE\s+(?:IF NOT EXISTS\s+)?["`\[]?\w+["`\]]?/i,'CREATE TABLE '+next).replace(pattern,replacement));
            raw.exec(`INSERT INTO ${next} (${columns}) SELECT ${columns} FROM ${table}; DROP TABLE ${table}; ALTER TABLE ${next} RENAME TO ${table};`);
            if(sequence!=null){raw.prepare('UPDATE sqlite_sequence SET seq=MAX(seq,?) WHERE name=?').run(sequence,table);if(!raw.prepare('SELECT 1 FROM sqlite_sequence WHERE name=?').get(table))raw.prepare('INSERT INTO sqlite_sequence(name,seq) VALUES(?,?)').run(table,sequence);}
            for(const row of extra)raw.exec(row.sql);
        }
        if(raw.prepare('PRAGMA foreign_key_check').all().some(r=>!priorViolations.has(JSON.stringify(r))))throw Error('Upgrade would create invalid references.');
        raw.exec('PRAGMA user_version=2');
    });} finally {raw.exec('PRAGMA foreign_keys=ON');}
}
migrateUnitSchema();
function query(method, sql, params, callback) {
    if (typeof params === 'function') { callback = params; params = []; }
    let result;
    try { result = raw.prepare(sql)[method](...params.map(v => v === undefined ? null : v)); }
    catch (err) { if (callback) return callback(err); throw err; }
    if (callback) return method === 'run' ? callback.call({ lastID: Number(result.lastInsertRowid), changes: Number(result.changes) }, null) : callback(null, result);
    return result;
}
function transaction(fn) {
    raw.exec('BEGIN IMMEDIATE');
    try { const result = fn(); raw.exec('COMMIT'); return result; }
    catch (err) { raw.exec('ROLLBACK'); throw err; }
}
module.exports = { raw, dataDir, dbPath, transaction, migratePurchaseCosts, PURCHASE_COST_MIGRATION_VERSION,
    get: (sql, params = [], cb) => query('get', sql, params, cb),
    all: (sql, params = [], cb) => query('all', sql, params, cb),
    run: (sql, params = [], cb) => query('run', sql, params, cb)
};
