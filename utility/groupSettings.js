'use strict';
const fs   = require('fs-extra');
const path = require('path');

const DATA_DIR     = path.join(process.cwd(), 'Data');
const SETTINGS_F   = path.join(DATA_DIR, 'groupsettings.json');
const LOCK_F       = path.join(DATA_DIR, 'grouplock.json');
const SPAM_F       = path.join(DATA_DIR, 'spamwhitelist.json');

fs.ensureDirSync(DATA_DIR);
fs.ensureDirSync(path.join(DATA_DIR, 'groupdp'));

function _read(file)       { try { return JSON.parse(fs.readFileSync(file, 'utf-8')); } catch { return {}; } }
function _write(file, data) { fs.writeFileSync(file, JSON.stringify(data, null, 2)); }

/* ── Group Settings (antijoin / antiout / onlyadmin / autoout) ─────────── */
function getSetting(botid, threadID, key, defaultVal = false) {
    const d = _read(SETTINGS_F);
    return d?.[botid]?.[String(threadID)]?.[key] ?? defaultVal;
}
function setSetting(botid, threadID, key, value) {
    const d = _read(SETTINGS_F);
    if (!d[botid]) d[botid] = {};
    if (!d[botid][String(threadID)]) d[botid][String(threadID)] = {};
    d[botid][String(threadID)][key] = value;
    _write(SETTINGS_F, d);
}

/* ── Group Lock ─────────────────────────────────────────────────────────── */
function getLock(botid, threadID, key, defaultVal = null) {
    const d = _read(LOCK_F);
    return d?.[botid]?.[String(threadID)]?.[key] ?? defaultVal;
}
function setLock(botid, threadID, key, value) {
    const d = _read(LOCK_F);
    if (!d[botid]) d[botid] = {};
    if (!d[botid][String(threadID)]) d[botid][String(threadID)] = {};
    d[botid][String(threadID)][key] = value;
    _write(LOCK_F, d);
}
function getThreadLock(botid, threadID) {
    const d = _read(LOCK_F);
    return d?.[botid]?.[String(threadID)] || {};
}

/* ── Spam Whitelist ─────────────────────────────────────────────────────── */
function isSpamWhitelisted(botid, id) {
    const d = _read(SPAM_F);
    return (d?.[botid] || []).includes(String(id));
}
function addSpamWhitelist(botid, id) {
    const d = _read(SPAM_F);
    if (!d[botid]) d[botid] = [];
    const s = String(id);
    if (!d[botid].includes(s)) d[botid].push(s);
    _write(SPAM_F, d);
}
function removeSpamWhitelist(botid, id) {
    const d = _read(SPAM_F);
    if (!d[botid]) return;
    d[botid] = d[botid].filter(x => x !== String(id));
    _write(SPAM_F, d);
}

module.exports = {
    getSetting, setSetting,
    getLock, setLock, getThreadLock,
    isSpamWhitelisted, addSpamWhitelist, removeSpamWhitelist
};
