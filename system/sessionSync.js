/**
 * GitHub Session Persistence (Render free tier fix)
 * ---------------------------------------------------
 * Render ka filesystem EPHEMERAL hai: har deploy/restart/spin-down pe
 * sessions/, bots.json aur botdata/ sab wipe ho jate hain — isliye bot
 * "connect toh hota hai par reply nahi karta" (server pe session hi nahi bachta).
 *
 * Ye module:
 *   1. restore()          → boot pe private GitHub repo se backup download karke
 *                           sessions/ + bots.json + botdata/ wapas laata hai
 *   2. backupNow(reason)  → current state ko tar.gz bana kar private repo me
 *                           upload karta hai
 *   3. markDirty()        → debounced auto-backup (5 min) jab bhi creds update hon
 *
 * Config (Render → Environment):
 *   GH_TOKEN        = GitHub personal access token (repo scope)
 *   GH_BACKUP_REPO  = "owner/repo" (PRIVATE repo — session secrets hain!)
 *
 * Agar env vars set nahi hain to module silently no-op rehta hai (bot normal chalta rahega).
 */

const { execFile } = require('child_process');
const fs           = require('fs-extra');
const os           = require('os');
const path         = require('path');
const logger       = require('../utility/logs.js');

const GH_TOKEN     = process.env.GH_TOKEN || '';
const GH_BACKUP    = process.env.GH_BACKUP_REPO || '';
const BACKUP_FILE  = 'backup.tar.gz';
const DEBOUNCE_MS  = 5 * 60 * 1000;   // auto-backup delay after creds change

let dirty   = false;
let timer   = null;
let running = false;

function enabled() { return Boolean(GH_TOKEN && GH_BACKUP); }

function repoPath(p) { return `/repos/${GH_BACKUP}${p}`; }

async function gh(method, urlPath, body) {
    const res = await fetch(`https://api.github.com${urlPath}`, {
        method,
        headers: {
            'Authorization':        `Bearer ${GH_TOKEN}`,
            'Accept':               'application/vnd.github+json',
            'User-Agent':           'whatsapp-bot-session-sync',
            'X-GitHub-Api-Version': '2022-11-28',
            ...(body ? { 'Content-Type': 'application/json' } : {})
        },
        body: body ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    return { ok: res.ok, status: res.status, json, text };
}

function run(cmd, args, opts = {}) {
    return new Promise((resolve, reject) => {
        execFile(cmd, args, opts, (err, stdout, stderr) => {
            if (err) reject(new Error(String(stderr || err.message).trim()));
            else resolve(stdout);
        });
    });
}

/** sessions/ + bots.json + botdata/ (tmp media exclude karke) ka tar.gz */
async function makeArchive() {
    const tmp   = path.join(os.tmpdir(), `wa-backup-${Date.now()}.tar.gz`);
    const stage = path.join(os.tmpdir(), `wa-stage-${Date.now()}`);
    fs.ensureDirSync('sessions');
    fs.ensureDirSync('botdata');

    // Pehle EK STABLE COPY banao, phir usko tar karo.
    // Live folder ko seedha tar karne se "file changed as we read it" /
    // "file removed before we read it" errors aate the (WhatsApp keys
    // backup ke dauran hi save ho rahi thin). In-flight .tmp files skip.
    for (const name of ['sessions', 'botdata']) {
        try {
            fs.copySync(name, path.join(stage, name), {
                filter: (src) => {
                    if (src.includes('sessions/temp_')) return false; // pairing symlink/temp
                    if (src.includes('botdata/tmp'))     return false; // tmp media
                    if (src.endsWith('.tmp'))            return false; // in-flight writes
                    return true;
                }
            });
        } catch {} // koi file copy ke waqt gayab hui to baaki copy phir bhi chalti rahe
    }
    try { fs.copySync('bots.json', path.join(stage, 'bots.json')); } catch {}

    await run('tar', ['czf', tmp, '-C', stage, 'sessions', 'bots.json', 'botdata']);
    fs.removeSync(stage);
    return tmp;
}

/** Abhi ka session state GitHub private repo pe upload karo */
async function backupNow(reason = 'update') {
    if (!enabled() || running) return false;
    running = true;
    try {
        const arch    = await makeArchive();
        const content = fs.readFileSync(arch).toString('base64');
        fs.removeSync(arch);

        // Existing file ka SHA lo (update ke liye zaroori)
        const cur = await gh('GET', repoPath(`/contents/${BACKUP_FILE}`));
        const sha = cur.ok ? cur.json.sha : undefined;

        const put = await gh('PUT', repoPath(`/contents/${BACKUP_FILE}`), {
            message: `bot backup: ${reason} @ ${new Date().toISOString()}`,
            content,
            ...(sha ? { sha } : {})
        });
        if (!put.ok) throw new Error(`upload ${put.status}: ${put.text.slice(0, 180)}`);

        dirty = false;
        logger(`Session backup saved to GitHub (${reason}).`, 'system');
        return true;
    } catch (err) {
        logger(`Session backup FAILED: ${err.message}`, 'error');
        dirty = true; // periodic retry phir koshish karega
        return false;
    } finally {
        running = false;
    }
}

/** Kuch change hua — 5 min baad auto-backup (har change pe nahi, API bachao) */
function markDirty(delayMs = DEBOUNCE_MS) {
    if (!enabled()) return;
    dirty = true;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; backupNow('auto'); }, delayMs);
}

/** Boot pe GitHub se backup wapas lao */
async function restore() {
    if (!enabled()) return false;
    try {
        const res = await gh('GET', repoPath(`/contents/${BACKUP_FILE}`));
        if (!res.ok) {
            if (res.status === 404) {
                logger('No session backup on GitHub yet (first run — pair a bot).', 'warn');
                return false;
            }
            throw new Error(`lookup failed: ${res.status} ${res.text.slice(0, 120)}`);
        }
        const buf = Buffer.from(String(res.json.content).replace(/\n/g, ''), 'base64');
        const tmp = path.join(os.tmpdir(), `wa-restore-${Date.now()}.tar.gz`);
        fs.writeFileSync(tmp, buf);
        await run('tar', ['xzf', tmp, '-C', process.cwd()]);
        fs.removeSync(tmp);
        logger('Session backup RESTORED from GitHub.', 'system');
        return true;
    } catch (err) {
        logger(`Session restore failed: ${err.message}`, 'error');
        return false;
    }
}

// Safety net: agar koi backup fail hua ho to har 10 min retry
setInterval(() => { if (dirty) backupNow('retry'); }, 10 * 60 * 1000).unref();

module.exports = { enabled, backupNow, markDirty, restore };
