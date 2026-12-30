require('dotenv').config();
const express = require('express');
const path = require('node:path');
const session = require('express-session');
const helmet = require('helmet');
const https = require('node:https');
const http = require('node:http');
const { startDiscovery } = require('./discovery');
const multer = require('multer');
const fs = require('node:fs');
const db = require('./database');
const accounts = require('./accounts');
const auth = require('./routes/auth');
const app = express();
const port = Number(process.env.PORT || 4420);
if (!Number.isInteger(port) || port<1 || port>65535) throw new Error('Invalid PORT');
const enableHttps = process.env.ENABLE_HTTPS === 'true';
const reverseProxy = process.env.REVERSE_PROXY_ENABLED === 'true';
if (reverseProxy) app.set('trust proxy', 1);
app.disable('x-powered-by');
const securityHeaders = secure => helmet({ strictTransportSecurity: secure ? undefined : false,
    crossOriginOpenerPolicy: secure ? undefined : false,
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: secure ? [] : null, scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"] } } });
const httpHeaders=securityHeaders(false), httpsHeaders=securityHeaders(true);
app.use((req,res,next)=>(req.secure?httpsHeaders:httpHeaders)(req,res,next));
app.use(express.json({limit:'100kb'}));
app.use(express.urlencoded({extended:false,limit:'100kb'}));
app.use(session({name:'leaf.sid',store:new accounts.Store(),secret:accounts.secret(),resave:false,saveUninitialized:false,cookie:{maxAge:7200000,secure:enableHttps ? true : reverseProxy ? 'auto' : false,httpOnly:true,sameSite:'strict'}}));
app.use((req,res,next)=>{
    if (!['GET','HEAD','OPTIONS'].includes(req.method)) {
        const origin=req.get('origin');
        const host=reverseProxy ? (req.get('x-forwarded-host') || req.get('host')).split(',')[0].trim() : req.get('host');
        if(req.get('sec-fetch-site')==='cross-site' || (origin && origin!==`${req.protocol}://${host}`)) return res.status(403).json({error:'Cross-origin request rejected.'});
    }
    res.set('Cache-Control','no-store'); next();
});
const publicDir=path.join(__dirname,'public');
app.get('/version',(req,res)=>res.json({version:require('./package.json').version}));
app.use('/',auth.router);
app.use('/',require('./routes/pages')(auth.requireAuthForPage));
for(const dir of ['assets','css','js']) app.use('/'+dir,express.static(path.join(publicDir,dir),{index:false}));
app.get('/manifest.json',(req,res)=>res.sendFile(path.join(publicDir,'manifest.json')));
const uploads=path.join(db.dataDir,'uploads');
fs.mkdirSync(uploads,{recursive:true});
const upload=multer({dest:uploads,limits:{fileSize:100*1024*1024,files:1,fields:0,parts:2}});
app.use('/api',auth.requireAuthForApi,require('./routes/api')(db,upload));
app.use((req,res)=>res.status(404).json({error:'Not found'}));
app.use((err,req,res,next)=>{ if(res.headersSent)return next(err); console.error(err.message);res.status(err instanceof multer.MulterError?400:err.status===413?413:err.status===400?400:500).json({error:err instanceof multer.MulterError?'Invalid upload or file exceeds 100 MB.':err.status===413?'Request exceeds the size limit.':err.status===400?'Invalid request.':'Request failed.'}); });
const protocol=enableHttps?'https':'http';
const server=enableHttps?https.createServer({key:fs.readFileSync(path.join(__dirname,'ssl','key.pem')),cert:fs.readFileSync(path.join(__dirname,'ssl','cert.pem'))},app):http.createServer(app);
let discovery, stopping=false;
server.listen(port,'0.0.0.0',()=>{
    console.log(`Leaf Ledger running at ${protocol}://localhost:${port}`);
    if(process.send) process.send('server-ready');
    if(process.env.MDNS_ENABLED!=='false') discovery=startDiscovery({port,protocol});
});
function shutdown() {
    if(stopping)return;
    stopping=true;
    const deadline=setTimeout(()=>{console.error('[Server Shutdown] Timed out.');process.exit(1);},10000);
    Promise.all([
        new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve())),
        discovery?discovery.stop():Promise.resolve()
    ]).then(()=>{clearTimeout(deadline);console.log('Server closed.');process.exit(0);},err=>{clearTimeout(deadline);console.error('[Server Shutdown]',err.message);process.exit(1);});
}
process.on('SIGTERM',shutdown);
process.on('SIGINT',shutdown);
