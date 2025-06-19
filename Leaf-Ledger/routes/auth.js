// leaf-ledger/routes/auth.js
const express = require('express');
const bcrypt = require('bcrypt');
const router = express.Router();

const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH;

function requireAuthForApi(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Unauthorized. Please log in to access this API.' });
    }
    next();
}

function requireAuthForPage(req, res, next) {
    if (!req.session.userId) {
        const originalUrl = req.originalUrl === '/' ? '/index.html' : req.originalUrl;
        return res.redirect(`/login.html?redirect=${encodeURIComponent(originalUrl)}&message=Please log in to access this page.&messageType=error`);
    }
    next();
}

router.post('/login', async (req, res) => {
    const { username, password } = req.body;

    if (username !== ADMIN_USERNAME) {
        return res.status(401).json({ error: 'Invalid username or password' });
    }

    const isMatch = await bcrypt.compare(password, ADMIN_PASSWORD_HASH);
    if (!isMatch) {
        return res.status(401).json({ error: 'Invalid username or password' });
    }

    req.session.userId = username;
    req.session.user = username;
    res.json({ success: true });
});

router.post('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            console.error("Logout error:", err);
            return res.status(500).json({ error: 'Logout failed' });
        }
        res.clearCookie('connect.sid');
        res.json({ message: 'Logged out successfully' });
    });
});

router.get('/session-check', (req, res) => {
    if (req.session.userId) {
        res.json({ loggedIn: true, username: req.session.username });
    } else {
        res.json({ loggedIn: false });
    }
});

module.exports = {
    router,
    requireAuthForApi,
    requireAuthForPage
};