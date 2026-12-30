/**
 * groupSettings.js — Per-group feature settings (antilink, antitag, etc.)
 * Stored in botdata/groupSettings.json, read fresh on every access.
 */
const fs   = require('fs-extra');
const path = require('path');

const FILE = path.join(process.cwd(), 'botdata', 'groupSettings.json');

function load() {
    try {
        if (!fs.existsSync(FILE)) {
            fs.writeFileSync(FILE, JSON.stringify({ antilink: {}, warnings: {} }, null, 2));
        }
        return JSON.parse(fs.readFileSync(FILE, 'utf-8'));
    } catch {
        return { antilink: {}, warnings: {} };
    }
}

function save(data) {
    try {
        fs.ensureDirSync(path.dirname(FILE));
        fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
    } catch {}
}

// ── ANTILINK ────────────────────────────────────────────────────────────────

function setAntilink(groupId, enabled, action) {
    const d = load();
    if (!d.antilink) d.antilink = {};
    d.antilink[groupId] = { enabled: !!enabled, action: action || 'delete' };
    save(d);
}

function getAntilink(groupId) {
    const d = load();
    return d.antilink?.[groupId] || null;
}

// ── WARNINGS ────────────────────────────────────────────────────────────────

function incrementWarning(groupId, userId) {
    const d = load();
    if (!d.warnings) d.warnings = {};
    if (!d.warnings[groupId]) d.warnings[groupId] = {};
    if (!d.warnings[groupId][userId]) d.warnings[groupId][userId] = 0;
    d.warnings[groupId][userId]++;
    save(d);
    return d.warnings[groupId][userId];
}

function resetWarning(groupId, userId) {
    const d = load();
    if (d.warnings?.[groupId]?.[userId] !== undefined) {
        d.warnings[groupId][userId] = 0;
        save(d);
    }
}

function getWarnings(groupId, userId) {
    const d = load();
    return d.warnings?.[groupId]?.[userId] || 0;
}

function clearWarnings(groupId, userId) {
    const d = load();
    if (d.warnings?.[groupId]) {
        delete d.warnings[groupId][userId];
        save(d);
    }
}

module.exports = { setAntilink, getAntilink, incrementWarning, resetWarning, getWarnings, clearWarnings };
