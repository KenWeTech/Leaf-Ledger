
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { randomUUID } = require('node:crypto');
const math = require('../ledger-math');

module.exports = function(db, upload, router = require('express').Router()) {
    function decorateStrains(rows) {
        const groups=new Map();
        for(const item of db.all('SELECT * FROM inventory')) {
            if(!groups.has(item.strain_id)) groups.set(item.strain_id,[]);
            groups.get(item.strain_id).push(item);
        }
        return rows.map(row=>({...row,...math.summarize(groups.get(row.id)||[])}));
    }
    function decorateItem(row) {
        return {...row, needs_releaf:math.qty(row.low_stock_threshold??0,true)>0n && math.qty(row.current_quantity,true)<=math.qty(row.low_stock_threshold??0,true), current_quantity:math.number(math.qty(row.current_quantity,true)), total_quantity:math.number(math.qty(row.total_quantity,true)), original_quantity:math.number(math.qty(row.original_quantity,true)), low_stock_threshold:math.number(math.qty(row.low_stock_threshold??0,true)), ...math.summarize([row]), amount_paid:row.paid_cents==null?null:math.money(BigInt(row.paid_cents))};
    }

    router.get('/strains', (req, res) => {
        const { type, thc_min, thc_max, cbd_min, cbd_max, favorite, sort_by, name, stock_status } = req.query;
        let sql = `SELECT s.* FROM strains s`;
        const params = [];
        const whereClauses = [];

        if (name) {
            whereClauses.push(`s.name LIKE ?`);
            params.push(`%${name}%`);
        }
        if (type) {
            whereClauses.push(`COALESCE(s.type, 'Unknown') = ?`);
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

        if (stock_status) {
            if (stock_status === 'in_stock') {
                sql += (whereClauses.length ? " AND " : " WHERE ") + "EXISTS (SELECT 1 FROM inventory i WHERE i.strain_id=s.id AND ROUND(i.current_quantity,6)>0)";
            } else if (stock_status === 'out_of_stock') {
                sql += (whereClauses.length ? " AND " : " WHERE ") + "NOT EXISTS (SELECT 1 FROM inventory i WHERE i.strain_id=s.id AND ROUND(i.current_quantity,6)>0)";
            }
        }

        let orderBy = 's.name ASC';
        if (sort_by === 'thc_desc') orderBy = 's.thc_percent DESC, s.name ASC';
        if (sort_by === 'cbd_desc') orderBy = 's.cbd_percent DESC, s.name ASC';
        sql += ` ORDER BY ${orderBy}`;

        db.all(sql, params, (err, rows) => {
            if (err) {
                console.error("Error fetching strains API:", err.message);
                res.status(500).json({ error: 'Failed to fetch strains' });
                return;
            }
            res.json(decorateStrains(rows));
        });
    });

    router.get('/strains/:id', (req, res) => {
        const id = req.params.id;
        const sql = `
            SELECT s.* FROM strains s
            WHERE s.id = ?
        `;
        db.get(sql, [id], (err, row) => {
            if (err) {
                res.status(500).json({ error: 'Failed to fetch strain' });
                return;
            }
            if (row) {
                res.json(decorateStrains([row])[0]);
            } else {
                res.status(404).json({ error: 'Strain not found' });
            }
        });
    });

    router.post('/strains', (req, res) => {
        const { name, type, thc_percent, cbd_percent, brand, batch_number, source, purchase_date, storage_location, favorite } = req.body;
        if(typeof name!=='string'||!name.trim()||!['Indica','Sativa','Hybrid','Unknown'].includes(type)||![thc_percent||0,cbd_percent||0].every(v=>Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100)) return res.status(400).json({error:'Invalid strain values.'});
        const favValue = (favorite === 'true' || favorite === true || favorite === '1' || favorite === 'on' || favorite === 1) ? 1 : 0;

        const sql = `INSERT INTO strains (name, type, thc_percent, cbd_percent, brand, batch_number, source, purchase_date, storage_location, favorite)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        db.run(sql, [name, type, thc_percent || 0, cbd_percent || 0, brand, batch_number, source, purchase_date, storage_location, favValue], function(err) {
            if (err) {
                console.error("Error inserting strain API:", err.message);
                res.status(400).json({ error: 'Could not add strain.' });
                return;
            }
            res.status(201).json({ id: this.lastID, name, type, thc_percent, cbd_percent, brand, batch_number, source, purchase_date, storage_location, favorite: favValue });
        });
    });

    router.put('/strains/:id', (req, res) => {
        const id = req.params.id;
        const { name, type, thc_percent, cbd_percent, brand, batch_number, source, purchase_date, storage_location, favorite } = req.body;
        if(typeof name!=='string'||!name.trim()||!['Indica','Sativa','Hybrid','Unknown'].includes(type)||![thc_percent||0,cbd_percent||0].every(v=>Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100)) return res.status(400).json({error:'Invalid strain values.'});
        const favValue = [1, '1', true, 'true', 'on'].includes(favorite) ? 1 : 0;

        const sql = `UPDATE strains SET name = ?, type = ?, thc_percent = ?, cbd_percent = ?, brand = ?, batch_number = ?, source = ?, purchase_date = ?, storage_location = ?, favorite = ?
                     WHERE id = ?`;
        db.run(sql, [name, type, thc_percent || 0, cbd_percent || 0, brand, batch_number, source, purchase_date, storage_location, favValue, id], function(err) {
            if (err) {
                console.error("Error updating strain API:", err.message);
                res.status(400).json({ error: 'Could not update strain.' });
                return;
            }
            if (this.changes === 0) {
                return res.status(404).json({ error: 'Strain not found for update.' });
            }
            res.json({ id: parseInt(id), name, type, thc_percent, cbd_percent, brand, batch_number, source, purchase_date, storage_location, favorite: favValue });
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

            if (db.get("SELECT COUNT(*) AS count FROM session_log WHERE strain_id=?", [id]).count) return res.status(409).json({error:"Strain has session history and cannot be deleted."});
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

    router.get('/inventory', (req, res) => {
        const { strain_id, stock_status, strain_name, unit, sort_by } = req.query;
        let sql = `SELECT i.*, s.name as strain_name, s.type as strain_type
                   FROM inventory i
                   JOIN strains s ON i.strain_id = s.id`;
        const params = [];
        const whereClauses = [];

        if (strain_id) {
            whereClauses.push("i.strain_id = ?");
            params.push(strain_id);
        }
        if (strain_name) { whereClauses.push('s.name LIKE ?'); params.push(`%${strain_name}%`); }
        if (unit) { whereClauses.push('i.unit = ?'); params.push(unit); }
        if (stock_status === 'low_stock' || stock_status === 'low') {
            whereClauses.push("ROUND(i.current_quantity,6) <= ROUND(i.low_stock_threshold,6) AND ROUND(i.low_stock_threshold,6) > 0");
        } else if (stock_status === 'out_of_stock') {
            whereClauses.push("ROUND(i.current_quantity,6) <= 0");
        } else if (stock_status === 'in_stock') {
            whereClauses.push("ROUND(i.current_quantity,6) > 0");
        }

        if (whereClauses.length > 0) {
            sql += " WHERE " + whereClauses.join(" AND ");
        }
        sql += ' ORDER BY ' + (new Map([['last_updated_desc','i.last_updated DESC'],['current_quantity_asc','i.unit ASC, i.current_quantity ASC'],['current_quantity_desc','i.unit ASC, i.current_quantity DESC']]).get(sort_by) || 's.name ASC, i.last_updated DESC');

        db.all(sql, params, (err, rows) => {
            if (err) {
                res.status(500).json({ error: 'Failed to fetch inventory' });
                return;
            }
            res.json(rows.map(decorateItem));
        });
    });

    router.get('/inventory/:id', (req, res) => {
        const id = req.params.id;
        db.get(`SELECT i.*, s.name as strain_name FROM inventory i JOIN strains s ON i.strain_id = s.id WHERE i.id = ?`, [id], (err, row) => {
            if (err) {
                res.status(500).json({ error: 'Failed to fetch inventory item' });
                return;
            }
            if (row) {
                res.json(decorateItem(row));
            } else {
                res.status(404).json({ error: 'Inventory item not found' });
            }
        });
    });

    router.post('/inventory', (req,res)=>{
        try {
            const b=req.body, unit=b.unit==='ounces_grams'?'grams':b.unit;
            const read=key=>math.convertQuantity(b[key],b.unit,unit,b[key+'_grams']);
            const total=read('total_quantity'), current=hasQuantity(b,'current_quantity')?read('current_quantity'):total, original=hasQuantity(b,'original_quantity')?read('original_quantity'):total, threshold=hasQuantity(b,'low_stock_threshold')?read('low_stock_threshold'):0n;
            if(!total || current>total || !math.isUnit(unit)) bad('Invalid inventory quantities or unit.');
            const paid=b.amount_paid==null||b.amount_paid===''?null:Number(math.cents(b.amount_paid));
            const now=new Date().toISOString();
            const id=db.transaction(()=>{
                if(!db.get('SELECT id FROM strains WHERE id=?',[b.strain_id]))bad('Strain not found.',404);
                return Number(db.run('INSERT INTO inventory(strain_id,total_quantity,original_quantity,current_quantity,unit,low_stock_threshold,history,last_updated,paid_cents) VALUES(?,?,?,?,?,?,?,?,?)',[b.strain_id,math.number(total),math.number(original),math.number(current),unit,math.number(threshold),JSON.stringify([{date:now,type:'added',amount:math.number(current),note:'Initial stock added'}]),now,paid]).lastInsertRowid);
            });
            res.status(201).json(decorateItem(inventory(id)));
        } catch(e){sessionFailure(res,e);}
    });

    router.put('/inventory/:id',(req,res)=>{
        try {
            const b=req.body;
            const result=db.transaction(()=>{
                const prior=inventory(req.params.id), inputUnit=b.unit??prior.unit, unit=inputUnit==='ounces_grams'?'grams':inputUnit;
                const read=key=>math.convertQuantity(b[key],inputUnit,unit,b[key+'_grams']);
                if(!math.isUnit(unit))bad('Invalid inventory unit.');
                if(inputUnit==='ounces_grams'&&!hasQuantity(b,'total_quantity'))bad('Enter the purchased quantity in ounces or grams.');
                if(unit!==prior.unit && (!hasQuantity(b,'total_quantity')||!hasQuantity(b,'current_quantity')||b.low_stock_threshold===undefined))bad('Enter all quantities when changing units.');
                const total=hasQuantity(b,'total_quantity')?read('total_quantity'):math.qty(prior.total_quantity,true), current=hasQuantity(b,'current_quantity')?read('current_quantity'):math.qty(prior.current_quantity,true), threshold=b.low_stock_threshold===undefined?math.qty(prior.low_stock_threshold??0,true):hasQuantity(b,'low_stock_threshold')?read('low_stock_threshold'):0n;
                if(!total || current>total)bad('Invalid inventory quantities or unit.');
                if(b.strain_id!==undefined && Number(b.strain_id)!==prior.strain_id)bad('Cannot change the strain of an existing inventory record.');
                if(unit!==prior.unit && db.get('SELECT COUNT(*) AS count FROM session_log WHERE inventory_id=?',[prior.id]).count)bad('Cannot change units for inventory with session history.',409);
                const paid=b.amount_paid===undefined?prior.paid_cents:b.amount_paid==null||b.amount_paid===''?null:Number(math.cents(b.amount_paid));
                const now=new Date().toISOString(), delta=current-math.qty(prior.current_quantity,true), history=JSON.parse(prior.history||'[]');
                if(unit!==prior.unit)history.push({date:now,type:'adjusted',amount:math.number(current),unit,note:'Inventory unit corrected',previous_unit:prior.unit,previous_quantity:prior.current_quantity});
                else if(delta)history.push({date:now,type:'adjusted',amount:math.number(delta),unit,note:'Inventory adjustment'});
                db.run('UPDATE inventory SET total_quantity=?,original_quantity=?,current_quantity=?,unit=?,low_stock_threshold=?,paid_cents=?,history=?,last_updated=? WHERE id=?',[math.number(total),unit===prior.unit?prior.original_quantity:math.number(total),math.number(current),unit,math.number(threshold),paid,JSON.stringify(history),now,prior.id]);
                return decorateItem(inventory(prior.id));
            });res.json(result);
        }catch(e){sessionFailure(res,e);}
    });

    router.delete('/inventory/:id', (req, res) => {
        const id = req.params.id;
        db.get("SELECT COUNT(*) as count FROM session_log WHERE inventory_id = ?", [id], (err, result) => {
            if (err) {
                return res.status(500).json({ error: 'Error checking session logs.' });
            }
            if (result.count > 0) {
                return res.status(409).json({error: "Inventory with session history cannot be deleted."});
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

    router.get('/sessions', (req, res) => {
        const { strain_id, strain_name, method, effects, sort_by, date_from, date_to, from_time, until_time } = req.query;
        let sql = `SELECT sl.*, s.name as strain_name
                   FROM session_log sl
                   LEFT JOIN strains s ON sl.strain_id = s.id`;
        const params = [];
        const whereClauses = [];

        if (strain_id) {
            whereClauses.push("sl.strain_id = ?");
            params.push(strain_id);
        }
        if (strain_name) { whereClauses.push('s.name LIKE ?'); params.push(`%${strain_name}%`); }
        if (from_time) { whereClauses.push("julianday(sl.date_time) >= julianday(?)"); params.push(from_time); }
        if (until_time) { whereClauses.push("julianday(sl.date_time) < julianday(?)"); params.push(until_time); }
        if (date_from) { whereClauses.push('date(sl.date_time) >= date(?)'); params.push(date_from); }
        if (date_to) { whereClauses.push('date(sl.date_time) <= date(?)'); params.push(date_to); }
        if (method) {
            whereClauses.push("sl.method LIKE ?");
            params.push(`%${method}%`);
        }
        if (typeof effects === "string") for (const effect of effects.split(",").map(v=>v.trim()).filter(Boolean)) { whereClauses.push("sl.effects LIKE ?"); params.push(`%${effect}%`); }

        if (whereClauses.length > 0) {
            sql += " WHERE " + whereClauses.join(" AND ");
        }
        sql += sort_by === "date_time_asc" ? " ORDER BY julianday(sl.date_time) ASC" : sort_by === "strain_name_asc" ? " ORDER BY s.name ASC, julianday(sl.date_time) DESC" : " ORDER BY julianday(sl.date_time) DESC";

        db.all(sql, params, (err, rows) => {
            if (err) {
                res.status(500).json({ error: 'Failed to fetch session logs' });
                return;
            }
            res.json(rows);
        });
    });

    function bad(message,status=400) { throw Object.assign(new Error(message),{status}); }
    function hasQuantity(body,key){return (body[key]!=null&&body[key]!=='')||(body[key+'_grams']!=null&&body[key+'_grams']!=='');}
    function amount(body,item) { const n=math.convertQuantity(body.amount_used,body.amount_unit||item.unit,item.unit,body.amount_used_grams); if(!n) bad('Amount must be positive at the inventory unit precision.'); return n; }
    function inventory(id) { const item=db.get('SELECT * FROM inventory WHERE id=?',[id]); if(!item) bad('Inventory item not found.',404); return item; }
    function changeStock(id,delta,sessionId,type) {
        const item=inventory(id); const quantity=math.qty(item.current_quantity,true)+delta;
        if(quantity < 0n || quantity > math.qty(item.total_quantity,true)) bad('Inventory quantity would be outside available stock limits.');
        const history=JSON.parse(item.history || '[]');
        const now=new Date().toISOString();
        history.push({date:now,type,amount:math.number(delta<0n?-delta:delta),direction:delta<0n?'decrease':'increase',note:`Via Session Log ID: ${sessionId}`});
        db.run('UPDATE inventory SET current_quantity=?,history=?,last_updated=? WHERE id=?',[math.number(quantity),JSON.stringify(history),now,id]);
    }
    function sessionMethod(value) { if(value==null||value==='')return null; if(typeof value!=='string')bad('Invalid method.'); return value.trim().toLowerCase().replace(/^./,c=>c.toUpperCase()); }
    function sessionDuration(value) { if(value==null||value==='')return null; const n=Number(value);if(!Number.isSafeInteger(n)||n<0)bad('Duration must be a nonnegative whole number.');return n; }
    function sessionDate(value) { const date=value ? new Date(value) : new Date(); if(!Number.isFinite(date.getTime())) bad('Invalid date.'); return date.toISOString(); }
    function sessionFailure(res,error) { if(!error.status) console.error(error); return res.status(error.status || 500).json({error:error.status?error.message:'Session operation failed.'}); }
    router.post('/sessions',(req,res)=>{
        try { const b=req.body; const id=db.transaction(()=>{
            const item=inventory(b.inventory_id), used=amount(b,item), date=sessionDate(b.date_time);
            const result=db.run('INSERT INTO session_log(inventory_id,strain_id,date_time,amount_used,unit,method,effects,duration_minutes,notes) VALUES(?,?,?,?,?,?,?,?,?)',[item.id,item.strain_id,date,math.number(used),item.unit,sessionMethod(b.method),b.effects,sessionDuration(b.duration_minutes),b.notes]);
            const id=Number(result.lastInsertRowid); changeStock(item.id,-used,id,'consumed'); return id;
        }); res.status(201).json({id,message:'Session logged successfully and inventory updated!'}); } catch(e){sessionFailure(res,e);}
    });

    router.get('/sessions/:id', (req, res) => {
      const sessionId = req.params.id;
      const sql = `
        SELECT sl.*, s.name AS strain_name, s.type
        FROM session_log sl
        LEFT JOIN strains s ON sl.strain_id = s.id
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

    router.put('/sessions/:id',(req,res)=>{
        try { const b=req.body; db.transaction(()=>{
            const old=db.get('SELECT * FROM session_log WHERE id=?',[req.params.id]); if(!old) bad('Session not found.',404);
            const item=inventory(b.inventory_id), used=amount(b,item), date=sessionDate(b.date_time);
            if(!db.get('SELECT id FROM inventory WHERE id=?',[old.inventory_id])) {
                if(Number(b.inventory_id)!==old.inventory_id) bad('Original inventory no longer exists; stock cannot be reconciled.',409);
            } else if(item.id===old.inventory_id) { const delta=math.qty(old.amount_used,true)-used; if(delta) changeStock(item.id,delta,old.id,'adjusted'); }
            else { changeStock(old.inventory_id,math.qty(old.amount_used,true),old.id,'adjusted'); changeStock(item.id,-used,old.id,'consumed'); }
            db.run('UPDATE session_log SET inventory_id=?,strain_id=?,amount_used=?,unit=?,method=?,effects=?,duration_minutes=?,notes=?,date_time=? WHERE id=?',[item.id,item.strain_id,math.number(used),item.unit,sessionMethod(b.method),b.effects,sessionDuration(b.duration_minutes),b.notes,date,old.id]);
        }); res.json({message:'Session updated successfully.'}); } catch(e){sessionFailure(res,e);}
    });
    router.delete('/sessions/:id',(req,res)=>{
        try { db.transaction(()=>{const old=db.get('SELECT * FROM session_log WHERE id=?',[req.params.id]); if(!old) bad('Session not found.',404);
            if(db.get('SELECT id FROM inventory WHERE id=?',[old.inventory_id])) changeStock(old.inventory_id,math.qty(old.amount_used,true),old.id,'adjusted');
            db.run('DELETE FROM session_log WHERE id=?',[old.id]);
        });res.json({message:'Session deleted successfully.'}); }catch(e){sessionFailure(res,e);}
    });

    router.get('/dashboard-summary',(req,res)=>{
        try {
            const count=t=>db.get(`SELECT COUNT(*) AS n FROM ${t}`).n;
            const items=db.all('SELECT * FROM inventory');
            res.json({strains:count('strains'),inventory:items.length,sessions:count('session_log'),lowStock:items.filter(i=>math.qty(i.low_stock_threshold??0,true)>0n && math.qty(i.current_quantity,true)<=math.qty(i.low_stock_threshold,true)).length,...math.summarize(items)});
        }catch(e){sessionFailure(res,e);}
    });

    router.get('/favorites', (req, res) => {
      const sql = `
        SELECT
          s.*,
          (SELECT GROUP_CONCAT(DISTINCT effects) FROM session_log WHERE strain_id=s.id) AS effects
        FROM strains s
        WHERE s.favorite = 1
        GROUP BY s.id
      `;
      db.all(sql, [], (err, rows) => {
        if (err) {
          console.error("Failed to fetch favorites:", err);
          return res.status(500).json({ error: "Database error" });
        }
        res.json(decorateStrains(rows));
      });
    });

    router.get('/feeling-lucky', (req, res) => {
      const sql = `
        SELECT
          s.*,
          MAX(sl.date_time) AS last_used, GROUP_CONCAT(DISTINCT sl.effects) AS effects
        FROM strains s
        LEFT JOIN session_log sl ON sl.strain_id = s.id
        GROUP BY s.id
        HAVING EXISTS (SELECT 1 FROM inventory i WHERE i.strain_id=s.id AND ROUND(i.current_quantity,6)>0)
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
        res.json(decorateStrains([selected || rows[0]])[0]);
      });
    });

    const tables=['strains','inventory','session_log'];
    const columns=Object.fromEntries(tables.map(t=>[t,db.all(`PRAGMA table_info(${t})`).map(c=>c.name)]));
    router.get('/database/export',(req,res)=>{
        const temp=path.join(db.dataDir,'uploads',randomUUID()+'.sqlite');
        try { db.run('VACUUM INTO ?',[temp]); res.download(temp,`leaf-ledger-db-backup-${new Date().toISOString().slice(0,10)}.sqlite`,err=>{fs.rmSync(temp,{force:true}); if(err&&!res.headersSent)res.status(500).json({error:'Export failed.'});}); }
        catch(e){fs.rmSync(temp,{force:true});res.status(500).json({error:'Export failed.'});}
    });
    router.post('/database/import',upload.single('db_import'),(req,res)=>{
        if(!req.file)return res.status(400).json({error:'Choose a database file.'});
        const temp=req.file.path; let source; let attached=false; let recovery; let legacyPricing=false; const incomingColumns={};
        try {
            source=new DatabaseSync(temp,{readOnly:true}); source.exec('PRAGMA trusted_schema=OFF');
            if(source.prepare('PRAGMA quick_check').all().some(r=>Object.values(r)[0]!=='ok')) bad('Database integrity check failed.');
            for(const t of tables){
                const row=source.prepare('SELECT type,sql FROM sqlite_schema WHERE name=?').get(t);
                const cols=source.prepare(`PRAGMA table_info(${t})`).all().map(c=>c.name);
                if(!row||row.type!=='table'||/CREATE\s+VIRTUAL/i.test(row.sql)||columns[t].some(c=>!cols.includes(c)&&!(t==='inventory'&&c==='paid_cents')))bad('Not a compatible Leaf Ledger backup.');
                incomingColumns[t]=columns[t].filter(c=>cols.includes(c));
            }
            legacyPricing=!incomingColumns.inventory.includes('paid_cents') || source.prepare('PRAGMA user_version').get().user_version<db.PURCHASE_COST_MIGRATION_VERSION;
            source.close(); source=null;
            const dir=path.join(db.dataDir,'backups');fs.mkdirSync(dir,{recursive:true}); recovery=path.join(dir,`before-import-${Date.now()}-${randomUUID()}.sqlite`);db.run('VACUUM INTO ?',[recovery]);
            db.run('ATTACH DATABASE ? AS incoming',[temp]); attached=true;
            db.transaction(()=>{
                for(const t of [...tables].reverse())db.run(`DELETE FROM main.${t}`);
                for(const t of tables){const cols=incomingColumns[t].join(',');db.run(`INSERT INTO main.${t} (${cols}) SELECT ${cols} FROM incoming.${t}`);}
                for(const item of db.all("SELECT * FROM inventory")) { if(!math.isUnit(item.unit))bad('Invalid inventory unit.'); math.qty(item.current_quantity,true); math.qty(item.total_quantity,true); math.qty(item.original_quantity,true); math.qty(item.low_stock_threshold??0,true); }
                if(legacyPricing)db.migratePurchaseCosts();
            });
            res.json({message:'Database imported successfully. Previous database saved in the backups folder.'});
        } catch(e){console.error('Import rejected:',e.message);res.status(400).json({error:'Import rejected. The current database was not replaced. Check that the backup is compatible and has valid references.'});}
        finally {if(source)source.close();if(attached)db.run('DETACH DATABASE incoming');fs.rmSync(temp,{force:true});}
    });
    return router;
};
