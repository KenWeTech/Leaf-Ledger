// leaf-ledger/database.js
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbDir = path.join(__dirname, 'data');
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}
const DB_PATH = path.join(dbDir, 'leaf-ledger-db.sqlite');

const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        initializeDb();
    }
});

function initializeDb() {
    db.serialize(() => {
        // 📦 Strains Table
        db.run(`
            CREATE TABLE IF NOT EXISTS strains (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                type TEXT CHECK(type IN ('Indica', 'Sativa', 'Hybrid')),
                thc_percent REAL DEFAULT 0,
                cbd_percent REAL DEFAULT 0,
                brand TEXT,
                batch_number TEXT,
                source TEXT,
                purchase_date TEXT, -- Store as ISO8601 string (YYYY-MM-DD)
                price_per_unit REAL,
                storage_location TEXT,
                favorite BOOLEAN DEFAULT 0
            )
        `, (err) => {
            if (err) console.error("Error creating strains table", err.message);
            else console.log("Strains table created or already exists.");
        });

        // 📊 Inventory Table
        db.run(`
            CREATE TABLE IF NOT EXISTS inventory (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                strain_id INTEGER NOT NULL,
                original_quantity REAL NOT NULL,
                total_quantity REAL NOT NULL,
                current_quantity REAL NOT NULL,
                unit TEXT CHECK(unit IN ('grams', 'ml', 'piece')), -- 'piece' for individual items
                low_stock_threshold REAL DEFAULT 0,
                history TEXT, -- JSON array of {date, type: "added"/"consumed"/"adjusted", amount, note}
                last_updated TEXT, -- Store as ISO8601 string
                FOREIGN KEY (strain_id) REFERENCES strains (id) ON DELETE CASCADE
            )
        `, (err) => {
            if (err) console.error("Error creating inventory table", err.message);
            else console.log("Inventory table created or already exists.");
        });

        // 🧪 Session Log Table
        db.run(`
            CREATE TABLE IF NOT EXISTS session_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                inventory_id INTEGER NOT NULL, -- Link to specific inventory item
                strain_id INTEGER NOT NULL, -- Denormalized for easier querying/if inventory item deleted
                date_time TEXT NOT NULL, -- Store as ISO8601 string
                amount_used REAL NOT NULL,
                unit TEXT NOT NULL, -- Unit used, should match inventory unit
                method TEXT, -- Smoke / Vape / Edible / Tincture etc.
                effects TEXT, -- Comma-separated tags or freeform
                duration_minutes INTEGER,
                notes TEXT,
                FOREIGN KEY (inventory_id) REFERENCES inventory (id) ON DELETE SET NULL,
                FOREIGN KEY (strain_id) REFERENCES strains (id) ON DELETE CASCADE
            )
        `, (err) => {
            if (err) console.error("Error creating session_log table", err.message);
            else console.log("Session Log table created or already exists.");
        });
    });
}

module.exports = db;