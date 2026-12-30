
const express = require('express');
const path = require('path');
const router = express.Router();

module.exports = function(requireAuthForPage) {
    router.get('/login.html', (req, res) => {
        if (require('./auth').loggedIn(req)) {
            return res.redirect('/');
        }
        res.sendFile(path.join(__dirname, '..', 'public', 'login.html'));
    });

    router.get(['/', '/index.html'], requireAuthForPage, (req, res) => {
        res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
    });

    router.get('/account.html', requireAuthForPage, (req, res) => res.redirect('/#settings'));

    const appHtmlPages = [
        'strains.html', 'add-strain.html', 'edit-strain.html', 'view-strain.html',
        'inventory.html', 'add-inventory.html', 'edit-inventory.html',
        'sessions.html', 'add-session.html', 'edit-session.html', 'view-session.html',
        'feeling-lucky.html', 'favorites.html'
    ];

    appHtmlPages.forEach(page => {
        router.get(`/${page}`, requireAuthForPage, (req, res) => {
            res.sendFile(path.join(__dirname, '..', 'public', page));
        });
    });

    return router;
};