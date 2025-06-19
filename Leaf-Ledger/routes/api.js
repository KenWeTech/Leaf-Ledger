// leaf-ledger/routes/api.js
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

/**
 * This function sets up all API routes.
 * @param {object} db - The database connection instance.
 * @returns {object} The configured Express router.
 */

module.exports = function(db, upload) {

    // ======== STRAINS API ========
    router.get('/strains', (req, res) => {
        const { type, thc_min, thc_max, cbd_min, cbd_max, favorite, sort_by, name, stock_status } = req.query;
        let sql = `SELECT s.*,
                   (SELECT SUM(COALESCE(i.current_quantity, 0)) FROM inventory i WHERE i.strain_id = s.id) as total_current_quantity,
                   (SELECT GROUP_CONCAT(DISTINCT i.low_stock_threshold) FROM inventory i WHERE i.strain_id = s.id) as low_stock_thresholds_str
                   FROM strains s`;
        const params = [];
        const whereClauses = [];

        if (name) {
            whereClauses.push(`s.name LIKE ?`);
            params.push(`%${name}%`);
        }
        if (type) {
            whereClauses.push(`s.type = ?`);
            params.push(type);
        }
        if (thc_min) {
            whereClauses.push(`s.thc_percent >= ?`);
            params.push(parseFloat(thc_min));
        }
        if (thc_max) {
            whereClauses.push(`s.thc_percent <= ?`);
            params.push(parseFloat(thc_max));
        }
        if (cbd_min) {
            whereClauses.push(`s.cbd_percent >= ?`);
            params.push(parseFloat(cbd_min));
        }
        if (cbd_max) {
            whereClauses.push(`s.cbd_percent <= ?`);
            params.push(parseFloat(cbd_max));
        }
        if (favorite === '1' || favorite === 'true') {
            whereClauses.push(`s.favorite = 1`);
        } else if (favorite === '0' || favorite === 'false') {
            whereClauses.push(`s.favorite = 0`);
        }

        if (whereClauses.length > 0) {
            sql += " WHERE " + whereClauses.join(" AND ");
        }

        sql += " GROUP BY s.id";

        if (stock_status) {
            if (stock_status === 'in_stock') {
                sql += " HAVING SUM(COALESCE((SELECT i.current_quantity FROM inventory i WHERE i.strain_id = s.id), 0)) > 0";
            } else if (stock_status === 'out_of_stock') {
                sql += " HAVING SUM(COALESCE((SELECT i.current_quantity FROM inventory i WHERE i.strain_id = s.id), 0)) <= 0";
            }
        }

        let orderBy = 's.name ASC';
        if (sort_by === 'thc_desc') orderBy = 's.thc_percent DESC, s.name ASC';
        if (sort_by === 'cbd_desc') orderBy = 's.cbd_percent DESC, s.name ASC';
        sql += ` ORDER BY ${orderBy}`;

        db.all(sql, params, (err, rows) => {
            if (err) {
                console.error("Error fetching strains API:", err.message);
                res.status(500).json({ error: 'Failed to fetch strains', details: err.message });
                return;
            }
            res.json(rows);
        });
    });

    router.get('/strains/:id', (req, res) => {
        const id = req.params.id;
        const sql = `
            SELECT s.*,
                   (SELECT SUM(COALESCE(i.current_quantity, 0)) FROM inventory i WHERE i.strain_id = s.id) as total_current_quantity
            FROM strains s
            WHERE s.id = ?
        `;
        db.get(sql, [id], (err, row) => {
            if (err) {
                res.status(500).json({ error: 'Failed to fetch strain', details: err.message });
                return;
            }
            if (row) {
                res.json(row);
            } else {
                res.status(404).json({ error: 'Strain not found' });
            }
        });
    });

    router.post('/strains', (req, res) => {
        const { name, type, thc_percent, cbd_percent, brand, batch_number, source, purchase_date, price_per_unit, storage_location, favorite } = req.body;
        const favValue = (favorite === 'true' || favorite === true || favorite === '1' || favorite === 'on') ? 1 : 0;

        const sql = `INSERT INTO strains (name, type, thc_percent, cbd_percent, brand, batch_number, source, purchase_date, price_per_unit, storage_location, favorite)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        db.run(sql, [name, type, thc_percent || 0, cbd_percent || 0, brand, batch_number, source, purchase_date, price_per_unit, storage_location, favValue], function(err) {
            if (err) {
                console.error("Error inserting strain API:", err.message);
                res.status(400).json({ error: `Could not add strain: ${err.message}` });
                return;
            }
            res.status(201).json({ id: this.lastID, name, type, thc_percent, cbd_percent, brand, batch_number, source, purchase_date, price_per_unit, storage_location, favorite: favValue });
        });
    });

    router.put('/strains/:id', (req, res) => {
        const id = req.params.id;
        const { name, type, thc_percent, cbd_percent, brand, batch_number, source, purchase_date, price_per_unit, storage_location, favorite } = req.body;
        const favValue = [1, '1', true, 'true', 'on'].includes(favorite) ? 1 : 0;

        const sql = `UPDATE strains SET name = ?, type = ?, thc_percent = ?, cbd_percent = ?, brand = ?, batch_number = ?, source = ?, purchase_date = ?, price_per_unit = ?, storage_location = ?, favorite = ?
                     WHERE id = ?`;
        db.run(sql, [name, type, thc_percent || 0, cbd_percent || 0, brand, batch_number, source, purchase_date, price_per_unit, storage_location, favValue, id], function(err) {
            if (err) {
                console.error("Error updating strain API:", err.message);
                res.status(400).json({ error: `Could not update strain: ${err.message}` });
                return;
            }
            if (this.changes === 0) {
                return res.status(404).json({ error: 'Strain not found for update.' });
            }
            res.json({ id: parseInt(id), name, type, thc_percent, cbd_percent, brand, batch_number, source, purchase_date, price_per_unit, storage_location, favorite: favValue });
        });
    });

    router.delete('/strains/:id', (req, res) => {
        const id = req.params.id;
        db.get("SELECT COUNT(*) as count FROM inventory WHERE strain_id = ?", [id], (err, result) => {
            if (err) {
                return res.status(500).json({ error: 'Error checking inventory before deleting strain.' });
            }
            if (result.count > 0) {
                return res.status(400).json({ error: `Cannot delete strain. It is currently in ${result.count} inventory record(s). Please remove from inventory first.` });
            }

            db.run("DELETE FROM strains WHERE id = ?", [id], function(err) {
                if (err) {
                    console.error("Error deleting strain API:", err.message);
                    res.status(500).json({ error: 'Could not delete strain.' });
                    return;
                }
                if (this.changes === 0) {
                    return res.status(404).json({ error: 'Strain not found for deletion.' });
                }
                res.status(200).json({ message: 'Strain deleted successfully!' });
            });
        });
    });


    // ======== INVENTORY API ========
    router.get('/inventory', (req, res) => {
        const { strain_id, stock_status } = req.query;
        let sql = `SELECT i.*, s.name as strain_name, s.type as strain_type
                   FROM inventory i
                   JOIN strains s ON i.strain_id = s.id`;
        const params = [];
        const whereClauses = [];

        if (strain_id) {
            whereClauses.push("i.strain_id = ?");
            params.push(strain_id);
        }
        if (stock_status === 'low') {
            whereClauses.push("i.current_quantity <= i.low_stock_threshold AND i.low_stock_threshold > 0");
        } else if (stock_status === 'out_of_stock') {
            whereClauses.push("i.current_quantity <= 0");
        } else if (stock_status === 'in_stock') {
            whereClauses.push("i.current_quantity > 0");
        }

        if (whereClauses.length > 0) {
            sql += " WHERE " + whereClauses.join(" AND ");
        }
        sql += " ORDER BY s.name ASC, i.last_updated DESC";

        db.all(sql, params, (err, rows) => {
            if (err) {
                res.status(500).json({ error: 'Failed to fetch inventory' });
                return;
            }
            res.json(rows);
        });
    });

    router.get('/inventory/:id', (req, res) => {
        const id = req.params.id;
        db.get(`SELECT i.*, s.name as strain_name FROM inventory i JOIN strains s ON i.strain_id = s.id WHERE i.id = ?`, [id], (err, row) => {
            if (err) {
                res.status(500).json({ error: 'Failed to fetch inventory item', details: err.message });
                return;
            }
            if (row) {
                res.json(row);
            } else {
                res.status(404).json({ error: 'Inventory item not found' });
            }
        });
    });

    router.post('/inventory', (req, res) => {
        const { strain_id, total_quantity, current_quantity, unit, low_stock_threshold, original_quantity } = req.body;

        const oq = original_quantity !== undefined && original_quantity !== ''
            ? parseFloat(original_quantity)
            : parseFloat(total_quantity);

        const cq = current_quantity !== undefined && current_quantity !== ''
            ? parseFloat(current_quantity)
            : parseFloat(total_quantity);

        if (isNaN(parseInt(strain_id)) || isNaN(parseFloat(total_quantity)) || isNaN(cq) || isNaN(oq) || !unit) {
            return res.status(400).json({ error: 'Missing required fields or invalid data types for inventory.' });
        }

        const historyEntry = {
            date: new Date().toISOString(),
            type: 'added',
            amount: parseFloat(total_quantity),
            note: 'Initial stock added'
        };
        const historyJson = JSON.stringify([historyEntry]);
        const lastUpdated = new Date().toISOString();

        const sql = `INSERT INTO inventory (strain_id, total_quantity, original_quantity, current_quantity, unit, low_stock_threshold, history, last_updated)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
        db.run(sql, [parseInt(strain_id), parseFloat(total_quantity), oq, cq, unit, low_stock_threshold || 0, historyJson, lastUpdated], function(err) {
            if (err) {
                res.status(400).json({ error: `Could not add inventory item: ${err.message}` });
                return;
            }
            res.status(201).json({
                id: this.lastID,
                strain_id: parseInt(strain_id),
                total_quantity: parseFloat(total_quantity),
                original_quantity: oq,
                current_quantity: cq,
                unit,
                low_stock_threshold: low_stock_threshold || 0
            });
        });
    });

    router.put('/inventory/:id', (req, res) => {
        const id = req.params.id;
        const { low_stock_threshold, total_quantity, current_quantity, unit, storage_location_inventory } = req.body;

        const fieldsToUpdate = {};
        if (low_stock_threshold !== undefined) fieldsToUpdate.low_stock_threshold = parseFloat(low_stock_threshold);
        if (total_quantity !== undefined) fieldsToUpdate.total_quantity = parseFloat(total_quantity);
        if (current_quantity !== undefined) fieldsToUpdate.current_quantity = parseFloat(current_quantity);
        if (unit !== undefined) fieldsToUpdate.unit = unit;
        if (storage_location_inventory !== undefined) fieldsToUpdate.storage_location_inventory = storage_location_inventory;

        if (Object.keys(fieldsToUpdate).length === 0) {
            return res.status(400).json({ error: "No valid fields provided for update." });
        }

        fieldsToUpdate.last_updated = new Date().toISOString();

        const setClauses = Object.keys(fieldsToUpdate).map(key => `${key} = ?`).join(', ');
        const values = [...Object.values(fieldsToUpdate), id];

        const sql = `UPDATE inventory SET ${setClauses} WHERE id = ?`;

        db.run(sql, values, function(err) {
            if (err) {
                res.status(400).json({ error: `Could not update inventory item: ${err.message}` });
                return;
            }
            if (this.changes === 0) {
                return res.status(404).json({ error: 'Inventory item not found for update.' });
            }
            db.get("SELECT i.*, s.name as strain_name FROM inventory i JOIN strains s ON i.strain_id = s.id WHERE i.id = ?", [id], (e, row) => {
                if(e) return res.status(500).json({ error: "Failed to fetch updated item", details: e.message});
                res.json(row)
            });
        });
    });

    router.delete('/inventory/:id', (req, res) => {
        const id = req.params.id;
        db.get("SELECT COUNT(*) as count FROM session_log WHERE inventory_id = ?", [id], (err, result) => {
            if (err) {
                return res.status(500).json({ error: 'Error checking session logs.' });
            }
            if (result.count > 0) {
            }

            db.run("DELETE FROM inventory WHERE id = ?", [id], function(err) {
                if (err) {
                    res.status(500).json({ error: 'Could not delete inventory item.' });
                    return;
                }
                if (this.changes === 0) {
                    return res.status(404).json({ error: 'Inventory item not found.' });
                }
                res.status(200).json({ message: 'Inventory item deleted successfully.' });
            });
        });
    });


    // ======== SESSION LOG API ========
    router.get('/sessions', (req, res) => {
        const { strain_id, method } = req.query;
        let sql = `SELECT sl.*, s.name as strain_name
                   FROM session_log sl
                   JOIN strains s ON sl.strain_id = s.id`;
        const params = [];
        const whereClauses = [];

        if (strain_id) {
            whereClauses.push("sl.strain_id = ?");
            params.push(strain_id);
        }
        if (method) {
            whereClauses.push("sl.method LIKE ?");
            params.push(`%${method}%`);
        }

        if (whereClauses.length > 0) {
            sql += " WHERE " + whereClauses.join(" AND ");
        }
        sql += " ORDER BY sl.date_time DESC";

        db.all(sql, params, (err, rows) => {
            if (err) {
                res.status(500).json({ error: 'Failed to fetch session logs' });
                return;
            }
            res.json(rows);
        });
    });

    router.post('/sessions', (req, res) => {
        const { inventory_id, amount_used, method, effects, duration_minutes, notes } = req.body;
        const dateTime = new Date().toISOString();

        if (!inventory_id || isNaN(parseFloat(amount_used)) || parseFloat(amount_used) <= 0) {
            return res.status(400).json({ error: 'Missing required fields (inventory_id, amount_used) or invalid amount.' });
        }
        const usedAmount = parseFloat(amount_used);

        db.get("SELECT strain_id, current_quantity, unit, history FROM inventory WHERE id = ?", [inventory_id], (err, inventoryItem) => {
            if (err || !inventoryItem) {
                return res.status(404).json({ error: 'Selected inventory item not found.' });
            }

            const newQuantity = inventoryItem.current_quantity - usedAmount;
            if (newQuantity < 0) {
                return res.status(400).json({ error: 'Amount used exceeds current quantity in stock.' });
            }

            const currentHistory = inventoryItem.history ? JSON.parse(inventoryItem.history) : [];
            const historyEntry = {
                date: dateTime,
                type: 'consumed',
                amount: usedAmount,
                method: method,
                effects: effects,
                notes: `Session logged (ID to be assigned)`
            };
            currentHistory.push(historyEntry);

            db.serialize(() => {
                db.run("BEGIN TRANSACTION;");
                const insertSessionSQL = `INSERT INTO session_log (inventory_id, strain_id, date_time, amount_used, unit, method, effects, duration_minutes, notes)
                                          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
                db.run(insertSessionSQL, [inventory_id, inventoryItem.strain_id, dateTime, usedAmount, inventoryItem.unit, method, effects, duration_minutes || null, notes], function(sessionErr) {
                    if (sessionErr) {
                        db.run("ROLLBACK;");
                        console.error("Error inserting session log API:", sessionErr.message);
                        return res.status(500).json({ error: `Could not log session: ${sessionErr.message}` });
                    }

                    const newSessionLogId = this.lastID;
                    const finalHistory = currentHistory.map(h =>
                        h.notes === `Session logged (ID to be assigned)`
                        ? { ...h, notes: `Via Session Log ID: ${newSessionLogId}` }
                        : h
                    );
                    const updatedHistoryJson = JSON.stringify(finalHistory);

                    const updateInventorySQL = `UPDATE inventory SET current_quantity = ?, history = ?, last_updated = ? WHERE id = ?`;
                    db.run(updateInventorySQL, [newQuantity, updatedHistoryJson, dateTime, inventory_id], (invErr) => {
                        if (invErr) {
                            db.run("ROLLBACK;");
                            console.error("Error updating inventory API:", invErr.message);
                            return res.status(500).json({ error: `Session logged, but failed to update inventory: ${invErr.message}` });
                        }
                        db.run("COMMIT;");
                        res.status(201).json({
                            id: newSessionLogId,
                            inventory_id,
                            strain_id: inventoryItem.strain_id,
                            message: 'Session logged successfully and inventory updated!'
                        });
                    });
                });
            });
        });
    });

    router.get('/sessions/:id', (req, res) => {
      const sessionId = req.params.id;
      const sql = `
        SELECT sl.*, inv.unit, inv.strain_id, s.name AS strain_name, s.type
        FROM session_log sl
        JOIN inventory inv ON sl.inventory_id = inv.id
        JOIN strains s ON inv.strain_id = s.id
        WHERE sl.id = ?
      `;
      db.get(sql, [sessionId], (err, session) => {
        if (err) {
          console.error("Error fetching session:", err.message);
          return res.status(500).json({ error: "Failed to fetch session data" });
        }
        if (!session) {
          return res.status(404).json({ error: "Session not found" });
        }
        res.json(session);
      });
    });

    router.put('/sessions/:id', (req, res) => {
      const sessionId = req.params.id;
      const { inventory_id, amount_used, method, effects, duration_minutes, notes, date_time } = req.body;

      if (!inventory_id || isNaN(parseFloat(amount_used)) || parseFloat(amount_used) <= 0 || !date_time) {
        return res.status(400).json({ error: 'Missing or invalid required fields.' });
      }

      const updateSQL = `
        UPDATE session_log
        SET inventory_id = ?, amount_used = ?, method = ?, effects = ?, duration_minutes = ?, notes = ?, date_time = ?
        WHERE id = ?
      `;
      db.run(updateSQL, [inventory_id, amount_used, method, effects, duration_minutes || null, notes, date_time, sessionId], function(err) {
        if (err) {
          console.error("Error updating session:", err.message);
          return res.status(500).json({ error: "Failed to update session." });
        }
        if (this.changes === 0) {
          return res.status(404).json({ error: "Session not found." });
        }
        res.json({ message: "Session updated successfully." });
      });
    });

    router.delete('/sessions/:id', (req, res) => {
        const id = req.params.id;
        db.run("DELETE FROM session_log WHERE id = ?", [id], function(err) {
            if (err) return res.status(500).json({ error: 'Failed to delete session.' });
            if (this.changes === 0) return res.status(404).json({ error: 'Session not found.' });
            res.json({ message: 'Session deleted successfully.' });
        });
    });


    // ======== DASHBOARD & OTHER APIs ========
    router.get('/dashboard-summary', async (req, res) => {
        try {
            const getCount = (sql) => new Promise((resolve, reject) =>
                db.get(sql, (err, row) => err ? reject(err) : resolve(row.count))
            );
            const getSubtotal = () => new Promise((resolve, reject) => {
                const sql = `
                    SELECT SUM(inventory.current_quantity * strains.price_per_unit) AS subtotal
                    FROM inventory
                    JOIN strains ON inventory.strain_id = strains.id
                `;
                db.get(sql, (err, row) => err ? reject(err) : resolve(row.subtotal || 0));
            });
            const getQuantitySubtotal = () => new Promise((resolve, reject) => {
                const sql = `SELECT SUM(current_quantity) AS quantitySubtotal FROM inventory`;
                db.get(sql, (err, row) => err ? reject(err) : resolve(row.quantitySubtotal || 0));
            });

            const strains = await getCount(`SELECT COUNT(*) AS count FROM strains`);
            const inventory = await getCount(`SELECT COUNT(*) AS count FROM inventory`);
            const sessions = await getCount(`SELECT COUNT(*) AS count FROM session_log`);
            const lowStock = await getCount(`
                SELECT COUNT(*) AS count FROM inventory
                WHERE current_quantity <= low_stock_threshold AND low_stock_threshold > 0
            `);
            const inventorySubtotal = await getSubtotal();
            const quantitySubtotal = await getQuantitySubtotal();

            res.json({ strains, inventory, sessions, lowStock, inventorySubtotal, quantitySubtotal });
        } catch (err) {
            console.error("Error generating dashboard summary:", err);
            res.status(500).json({ error: "Failed to generate summary", detail: err.message });
        }
    });

    router.get('/favorites', (req, res) => {
      const sql = `
        SELECT 
          s.*, 
          IFNULL(SUM(i.current_quantity), 0) AS total_current_quantity
        FROM strains s
        LEFT JOIN inventory i ON i.strain_id = s.id
        WHERE s.favorite = 1
        GROUP BY s.id
      `;
      db.all(sql, [], (err, rows) => {
        if (err) {
          console.error("Failed to fetch favorites:", err);
          return res.status(500).json({ error: "Database error" });
        }
        res.json(rows);
      });
    });

    router.get('/feeling-lucky', (req, res) => {
      const sql = `
        SELECT 
          s.*, 
          IFNULL(SUM(i.current_quantity), 0) AS total_current_quantity,
          MAX(sl.date_time) AS last_used
        FROM strains s
        LEFT JOIN inventory i ON i.strain_id = s.id
        LEFT JOIN session_log sl ON sl.strain_id = s.id
        GROUP BY s.id
        HAVING total_current_quantity > 0
      `;
      db.all(sql, [], (err, rows) => {
        if (err) {
          console.error("Failed to fetch feeling lucky list:", err);
          return res.status(500).json({ error: "Database error" });
        }
        if (!rows.length) {
          return res.status(404).json({ error: "No strains available with inventory" });
        }
        const now = new Date();
        const weighted = rows.map(row => {
          const lastUsed = row.last_used ? new Date(row.last_used) : new Date(0);
          const daysSince = Math.max(1, Math.floor((now - lastUsed) / (1000 * 60 * 60 * 24)));
          return { ...row, weight: daysSince };
        });
        const totalWeight = weighted.reduce((sum, r) => sum + r.weight, 0);
        const rand = Math.random() * totalWeight;
        let cumulative = 0;
        let selected;
        for (const row of weighted) {
          cumulative += row.weight;
          if (rand <= cumulative) {
            selected = row;
            break;
          }
        }
        res.json(selected || rows[0]);
      });
    });

// ======== DATABASE MANAGEMENT API ========
    router.get('/database/export', (req, res) => {
        const dbPath = path.join(__dirname, '..', 'data', 'leaf-ledger-db.sqlite');
        const backupFileName = `leaf-ledger-db-backup-${new Date().toISOString().split('T')[0]}.sqlite`;
        
        res.download(dbPath, backupFileName, (err) => {
            if (err) {
                if (!res.headersSent) {
                    console.error("Error preparing database for download:", err.message);
                    res.status(500).json({ error: 'Could not download the database file. Check server logs.' });
                } else {
                    console.error("An error occurred after the download started:", err.message);
                }
            } else {
                console.log('Database export successful.');
            }
        });
    });

    router.post('/database/import', upload.single('db_import'), (req, res) => {
        if (!req.file) {
            return res.status(400).json({ error: 'No database file was uploaded.' });
        }

        const tempPath = req.file.path;
        const dbPath = path.join(__dirname, '..', 'data', 'leaf-ledger-db.sqlite');

        console.log(`Attempting to import database from: ${tempPath}`);
        console.log(`This will overwrite the current database at: ${dbPath}`);

        try {
            db.close((err) => {
                if (err) {
                    console.error('Error closing the database:', err.message);
                }
                console.log('Database connection closed.');

                fs.rename(tempPath, dbPath, (renameErr) => {
                    if (renameErr) {
                        console.error('Error replacing database file:', renameErr);
                        return res.status(500).json({ error: 'Failed to replace the database file.' });
                    }

                    console.log('Database file replaced successfully.');
                    res.status(200).json({ message: 'Database imported successfully.' });

                    console.log('Server is shutting down for restart to load new database...');
                    process.exit(1);
                });
            });
        } catch (e) {
            console.error('A critical error occurred during database import:', e);
            res.status(500).json({ error: 'A critical error occurred during the import process.' });
            fs.unlink(tempPath, () => {});
        }
    });

    return router;
};