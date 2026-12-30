const express = require('express');
const accounts = require('../accounts');
const {validPassword,hashPassword,verifyPassword}=require('../password');
const router = express.Router();
const attempts = new Map();
function limit(req,res,next) {
    const now=Date.now();
    for (const [key,value] of attempts) if (value.until <= now) attempts.delete(key);
    const key=req.ip;
    const value=attempts.get(key) || { count:0,until:now+15*60000 };
    if (value.count>=10 || (!attempts.has(key) && attempts.size>=10000)) return res.status(429).json({error:'Too many attempts. Try again later.'});
    value.count++; attempts.set(key,value); next();
}
function loggedIn(req) { const a=accounts.account(); return !!(a && req.session.userId===a.id && req.session.version===a.version); }
function requireAuthForApi(req,res,next) { if (!loggedIn(req)) return res.status(401).json({error:'Please log in.'}); next(); }
function requireAuthForPage(req,res,next) { if (!loggedIn(req)) return res.redirect('/login.html?redirect='+encodeURIComponent(req.originalUrl)); next(); }
function credentials(username,password,allowShortPassword) { return typeof username==='string' && username.trim().length>=1 && username.trim().length<=64 && validPassword(password,allowShortPassword); }
function signIn(req,res,next,a) { req.session.regenerate(err=> { if(err) return next(err); req.session.userId=a.id; req.session.version=a.version; req.session.save(err=>err?next(err):res.json({success:true})); }); }
router.get('/setup-status',(req,res)=>res.json({required:!accounts.account()}));
router.post('/setup',limit,async(req,res,next)=>{
    try { const {username,password,allowShortPassword}=req.body; if(accounts.account()) return res.status(409).json({error:'Account already configured.'});
    if(!credentials(username,password,allowShortPassword)) return res.status(400).json({error:'Enter a username and a password of at least 8 characters, or select Allow a shorter password. A password cannot be empty.'});
    if(!accounts.create(username.trim(),await hashPassword(accounts.bcrypt,password))) return res.status(409).json({error:'Setup is no longer available.'});
    signIn(req,res,next,accounts.account()); } catch(e){next(e);}
});
router.post('/login',limit,async(req,res,next)=>{
    try { const {username,password}=req.body; const a=accounts.account();
    if(!a || typeof username!=='string' || username!==a.username || !await verifyPassword(accounts.bcrypt,password,a.hash)) return res.status(401).json({error:'Invalid username or password'});
    attempts.delete(req.ip); signIn(req,res,next,a); } catch(e){next(e);}
});
router.post('/account',requireAuthForApi,limit,async(req,res,next)=>{
    try { const {username,password,currentPassword,allowShortPassword}=req.body; const a=accounts.account();
    if(!credentials(username,password,allowShortPassword)) return res.status(400).json({error:'Enter a username and a password of at least 8 characters, or select Allow a shorter password. A password cannot be empty.'});
    if(!await verifyPassword(accounts.bcrypt,currentPassword,a.hash)) return res.status(403).json({error:'Current password is incorrect.'});
    if(!accounts.update(username.trim(),await hashPassword(accounts.bcrypt,password),a.version)) return res.status(409).json({error:'Account changed. Sign in again.'});
    attempts.delete(req.ip); signIn(req,res,next,accounts.account()); } catch(e){next(e);}
});
router.post('/logout',(req,res,next)=>req.session.destroy(err=>{if(err)return next(err);res.clearCookie('leaf.sid',{path:'/'});res.json({success:true});}));
router.get('/session-check',(req,res)=>res.json({loggedIn:loggedIn(req),username:loggedIn(req)?accounts.account().username:undefined}));
module.exports={router,requireAuthForApi,requireAuthForPage,loggedIn};
