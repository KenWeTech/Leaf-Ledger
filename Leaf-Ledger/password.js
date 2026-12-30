const { createHash } = require('node:crypto');
const prefix = 'sha384-bcrypt:';
function validPassword(password, allowShortPassword = false) {
    return typeof password === 'string' && password.length > 0 && (allowShortPassword === true || Array.from(password).length >= 8);
}
function digest(password) {
    return createHash('sha384').update('Leaf Ledger password v1\0').update(password, 'utf8').digest('base64');
}
async function hashPassword(bcrypt, password) {
    if (Buffer.byteLength(password, 'utf8') <= 72) return bcrypt.hash(password, 12);
    return prefix + await bcrypt.hash(digest(password), 12);
}
async function verifyPassword(bcrypt, password, hash) {
    if (typeof password !== 'string' || password.length === 0 || typeof hash !== 'string') return false;
    if (hash.startsWith(prefix)) return bcrypt.compare(digest(password), hash.slice(prefix.length));
    if (Buffer.byteLength(password, 'utf8') > 72) return false;
    return bcrypt.compare(password, hash);
}
module.exports = { validPassword, hashPassword, verifyPassword };
