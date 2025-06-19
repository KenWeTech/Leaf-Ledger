require('dotenv').config();
const express = require('express');
const path = require('path');
const session = require('express-session');
const db = require('./database');
const crypto = require('crypto');
const helmet = require('helmet');
const SQLiteStore = require('better-sqlite3-session-store')(session);
const Database = require('better-sqlite3');
const https = require('https');
const multer = require('multer');
const fs = require('fs');

const app = express();
const HTTP_PORT = process.env.HTTP_PORT || 7000;
const HTTPS_PORT = process.env.HTTPS_PORT || 7443;
const HOST = '0.0.0.0';

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)){
    fs.mkdirSync(uploadDir);
}

const upload = multer({ dest: uploadDir });

const enableHttps = process.env.ENABLE_HTTPS === 'true';
const reverseProxyEnabled = process.env.REVERSE_PROXY_ENABLED === 'true';

if (reverseProxyEnabled) {
    console.log("App configured to run behind a reverse proxy: 'trust proxy' is enabled.");
    app.set('trust proxy', 1);
}

const helmetConfig = {};
if (enableHttps || reverseProxyEnabled) {
    helmetConfig.hsts = true;
    helmetConfig.contentSecurityPolicy = {
        directives: {
            ...helmet.contentSecurityPolicy.getDefaultDirectives(),
            "script-src": ["'self'", "'unsafe-inline'"],
            "style-src": ["'self'", "'unsafe-inline'"]
        }
    };
    helmetConfig.crossOriginOpenerPolicy = { policy: 'same-origin' };
} else {
    helmetConfig.hsts = false;
    helmetConfig.contentSecurityPolicy = false;
    helmetConfig.crossOriginOpenerPolicy = false;
}
app.use(helmet(helmetConfig));


const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(64).toString('hex');
if (sessionSecret.includes('replace-this-with-a-strong-secret') || (process.env.NODE_ENV === 'production' && sessionSecret.length < 32)) {
    console.warn('⚠️ WARNING: Review session secret for production readiness! Set a strong, unique SESSION_SECRET environment variable.');
}

const sessionDb = new Database(path.join(__dirname, 'session.db'));

app.use(session({
    store: new SQLiteStore({
        client: sessionDb,
        expired: {
            clear: true,
            intervalMs: 900000
        }
    }),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 1000 * 60 * 60 * 2,
        secure: enableHttps || reverseProxyEnabled,
        httpOnly: true,
        sameSite: 'lax'
    }
}));


app.use(express.static(path.join(__dirname, 'public')));


const auth = require('./routes/auth');
const pageRoutes = require('./routes/pages')(auth.requireAuthForPage);
const apiRoutes = require('./routes/api')(db, upload); 


app.use('/', auth.router);

app.use('/', pageRoutes);

app.use('/api', auth.requireAuthForApi, apiRoutes);


app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API endpoint not found' });
    }
    res.status(404).sendFile(path.join(__dirname, 'public', '404.html'), (err) => {
        if (err) {
            res.status(404).send("Page not found, and the 404.html file was not available.");
        }
    });
});



app.listen(HTTP_PORT, HOST, () => {
    console.log(`✅ HTTP Server running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${HTTP_PORT}`);
});

if (enableHttps) {
    const sslDir = path.join(__dirname, 'ssl');
    const certPath = path.join(sslDir, 'cert.pem');
    const keyPath = path.join(sslDir, 'key.pem');

    try {
        if (!fs.existsSync(sslDir)) {
            console.error(`❌ Error: SSL directory not found at ${sslDir}. Cannot start HTTPS server.`);
        } else if (!fs.existsSync(certPath)) {
            console.error(`❌ Error: 'cert.pem' not found in SSL directory: ${certPath}. Cannot start HTTPS server.`);
        } else if (!fs.existsSync(keyPath)) {
            console.error(`❌ Error: 'key.pem' not found in SSL directory: ${keyPath}. Cannot start HTTPS server.`);
        } else {
            const privateKey = fs.readFileSync(keyPath, 'utf8');
            const certificate = fs.readFileSync(certPath, 'utf8');
            const credentials = { key: privateKey, cert: certificate };

            const httpsServer = https.createServer(credentials, app);

            httpsServer.listen(HTTPS_PORT, HOST, () => {
                console.log(`✅ HTTPS Server running at https://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${HTTPS_PORT}`);
            });
        }
    } catch (err) {
        console.error(`❌ Failed to start HTTPS server: ${err.message}`);
    }
}
