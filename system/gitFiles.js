/**
 * GitHub file store — MongoDB ka drop-in replacement
 * ------------------------------------------------
 * Purana system mara hua MongoDB Atlas use karta tha (DNS hi resolve nahi
 * hota tha). Ab files PRIVATE GitHub repo me store hoti hain — wahi repo
 * jo session backup ke liye use hoti hai. Koi extra service, koi bill nahi.
 *
 * Repo layout (GH_BACKUP_REPO me):
 *   files/meta.json              → { seq, cursors: { sip, hc, ziv, dark, all } }
 *   files/<cat>/index.json       → us category ki files ki list (metadata)
 *   files/<cat>/<seq>.json       → asli file (base64) + info
 *
 * Commands (zong→sip, jazz→hc, ziv→ziv, onic→dark, naeem→all, upload, fulldel)
 * wahi module API use karte hain jo pehle mongoFiles.js deta tha.
 *
 * Env vars (Render → Environment):
 *   GH_TOKEN        = GitHub personal access token (repo scope)
 *   GH_BACKUP_REPO  = "owner/repo" (PRIVATE repo)
 */

const GH_TOKEN   = process.env.GH_TOKEN || '';
const GH_BACKUP  = process.env.GH_BACKUP_REPO || '';

const CATEGORIES = ['sip', 'hc', 'ziv', 'dark'];
const CAPTION    = 'own bye Naeem';
const MAX_SIZE   = 15 * 1024 * 1024; // 15 MB

function enabled() {
    return Boolean(GH_TOKEN && GH_BACKUP);
}

function notConfiguredError() {
    return new Error(
        'GitHub storage configured nahi hai!\n\n' +
        'Render Dashboard → Environment me ye env vars set karein:\n' +
        '• GH_TOKEN = GitHub personal access token\n' +
        '• GH_BACKUP_REPO = kajulpalak-beep/whatsapp-bot-backup'
    );
}

function repoPath(p) { return `/repos/${GH_BACKUP}${p}`; }

// ── GitHub Contents API helpers ────────────────────────────────────────────

async function gh(method, urlPath, body) {
    const res = await fetch(`https://api.github.com${urlPath}`, {
        method,
        headers: {
            'Authorization':        `Bearer ${GH_TOKEN}`,
            'Accept':               'application/vnd.github+json',
            'User-Agent':           'whatsapp-bot-file-store',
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

function b64(obj) { return Buffer.from(JSON.stringify(obj), 'utf-8').toString('base64'); }
function unb64(content) { return JSON.parse(Buffer.from(String(content).replace(/\n/g, ''), 'base64').toString('utf-8')); }

/** Repo se JSON file padho; 404 pe null */
async function getJSON(path) {
    const res = await gh('GET', repoPath(`/contents/${path}`));
    if (!res.ok) {
        if (res.status === 404) return null;
        if (res.status === 401) throw new Error('GitHub token invalid/expired hai (GH_TOKEN check karein).');
        throw new Error(`GitHub read fail (${path}): ${res.status}`);
    }
    return unb64(res.json.content);
}

/** JSON file repo me likho (sha ke sath update; conflict pe 1 retry) */
async function putJSON(path, obj, message) {
    for (let attempt = 0; attempt < 3; attempt++) {
        const cur = await gh('GET', repoPath(`/contents/${path}`));
        if (!cur.ok && cur.status !== 404) throw new Error(`GitHub read fail (${path}): ${cur.status}`);
        const sha = cur.ok ? cur.json.sha : undefined;
        const put = await gh('PUT', repoPath(`/contents/${path}`), {
            message,
            content: b64(obj),
            ...(sha ? { sha } : {})
        });
        if (put.ok) return;
        if (put.status === 409 || put.status === 422) { // sha conflict → dobara
            await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
            continue;
        }
        throw new Error(`GitHub write fail (${path}): ${put.status} ${put.text.slice(0, 120)}`);
    }
    throw new Error(`GitHub write conflict (${path}) — dobara try karein.`);
}

async function deleteGHFile(path, message) {
    const cur = await gh('GET', repoPath(`/contents/${path}`));
    if (!cur.ok) return; // pehle se nahi hai
    const del = await gh('DELETE', repoPath(`/contents/${path}`), { message, sha: cur.json.sha });
    if (!del.ok) throw new Error(`GitHub delete fail (${path}): ${del.status}`);
}

// ── Meta (seq + round-robin cursors) ──────────────────────────────────────

async function readMeta() {
    const m = await getJSON('files/meta.json');
    return m || { seq: 0, cursors: {} };
}

async function writeMeta(meta) {
    await putJSON('files/meta.json', meta, 'file-store: update meta');
}

// ── Per-category index ─────────────────────────────────────────────────────

async function readIndex(cat) {
    const idx = await getJSON(`files/${cat}/index.json`);
    return idx && Array.isArray(idx.files) ? idx : { files: [] };
}

async function writeIndex(cat, index) {
    await putJSON(`files/${cat}/index.json`, index, `file-store: update ${cat} index`);
}

// ── API (mongoFiles.js jaisa hi) ───────────────────────────────────────────

async function saveFile(category, { filename, mimetype, dataBase64, size, uploadedBy }) {
    if (!enabled()) throw notConfiguredError();
    if (!CATEGORIES.includes(category)) throw new Error(`Unknown category: ${category}`);

    const index = await readIndex(category);

    // Same naam + same size = same file, dobara save na karein
    const dup = index.files.find(f => f.filenameLower === String(filename).toLowerCase() && f.size === size);
    if (dup) return { duplicate: true };

    const meta = await readMeta();
    meta.seq = (meta.seq || 0) + 1;
    const seq = meta.seq;

    // 1) File blob save karo
    await putJSON(`files/${category}/${seq}.json`, {
        filename,
        mimetype: mimetype || 'application/octet-stream',
        data: dataBase64,
        size,
        uploadedBy: uploadedBy || 'unknown',
        uploadedAt: new Date().toISOString(),
        seq
    }, `file-store: add ${filename} (${category})`);

    // 2) Index + meta update
    index.files.push({
        seq, filename,
        filenameLower: String(filename).toLowerCase(),
        size, mimetype: mimetype || 'application/octet-stream'
    });
    await writeIndex(category, index);
    await writeMeta(meta);

    return { ok: true, count: index.files.length };
}

async function loadEntry(category, seq) {
    const entry = await getJSON(`files/${category}/${seq}.json`);
    if (!entry) throw new Error(`File ${category}/${seq} repo me nahi mili (index corrupt?).`);
    return entry;
}

/** Category ki agli file (round-robin, no repeat) */
async function getNext(category) {
    if (!enabled()) throw notConfiguredError();
    const index = await readIndex(category);
    if (!index.files.length) return null;

    const meta  = await readMeta();
    const cursor = meta.cursors[category] || 0;

    let next = index.files.find(f => f.seq >= cursor);
    if (!next) next = index.files.reduce((a, b) => (a.seq <= b.seq ? a : b)); // cycle restart

    meta.cursors[category] = next.seq + 1;
    await writeMeta(meta);

    const entry = await loadEntry(category, next.seq);
    return { ...entry, filename: next.filename, size: next.size };
}

/** Sab categories ki mila-jula round-robin (no repeat) */
async function getNextAll() {
    if (!enabled()) throw notConfiguredError();
    const meta = await readMeta();
    const cursor = meta.cursors.all || 0;

    // Har category ka best candidate dekho (bina consume kiye)
    let best = null;
    const indexes = {};
    for (const cat of CATEGORIES) {
        indexes[cat] = await readIndex(cat);
        let cand = indexes[cat].files.find(f => f.seq >= cursor);
        if (!cand && indexes[cat].files.length) {
            cand = indexes[cat].files.reduce((a, b) => (a.seq <= b.seq ? a : b));
        }
        if (cand && (!best || cand.seq < best.seq)) best = { cat, file: cand };
    }
    if (!best) return null;

    meta.cursors.all = best.file.seq + 1;
    await writeMeta(meta);

    const entry = await loadEntry(best.cat, best.file.seq);
    return { ...entry, filename: best.file.filename, size: best.file.size };
}

async function getCounts() {
    if (!enabled()) throw notConfiguredError();
    const per = {};
    let total = 0;
    for (const cat of CATEGORIES) {
        const idx = await readIndex(cat);
        per[cat] = idx.files.length;
        total   += idx.files.length;
    }
    return { per, total };
}

/** Sab folders khali karta hai (files + indexes + meta reset) */
async function deleteAll() {
    if (!enabled()) throw notConfiguredError();
    const counts = await getCounts();

    for (const cat of CATEGORIES) {
        const idx = await readIndex(cat);
        for (const f of idx.files) {
            await deleteGHFile(`files/${cat}/${f.seq}.json`, `file-store: delete ${cat}/${f.seq}`);
        }
        await deleteGHFile(`files/${cat}/index.json`, `file-store: clear ${cat} index`);
    }
    await putJSON('files/meta.json', { seq: 0, cursors: {} }, 'file-store: reset meta');

    return counts;
}

// Stateless hai (GitHub REST) — purane mongo connection reset ki jagah no-op
function reset() {}

// ── WhatsApp send helper ───────────────────────────────────────────────────

async function sendNextFile(sock, msg, category) {
    const jid = msg.key.remoteJid;

    let file;
    try {
        file = category === 'all' ? await getNextAll() : await getNext(category);
    } catch (err) {
        reset();
        throw err;
    }

    if (!file) {
        const label = category === 'all'
            ? 'koi bhi file'
            : `koi *${category}* file`;
        return sock.sendMessage(jid, {
            text: `❌ Database mein abhi ${label} mojood nahi.\n\n` +
                  `📁 Pehle kisi file ko reply kar ke *.upload* bhejein.`
        }, { quoted: msg });
    }

    return sock.sendMessage(jid, {
        document: Buffer.from(file.data, 'base64'),
        fileName: file.filename,
        mimetype: file.mimetype,
        caption: CAPTION
    }, { quoted: msg });
}

module.exports = {
    CATEGORIES,
    CAPTION,
    MAX_SIZE,
    enabled,
    getJSON,
    putJSON,
    reset,
    saveFile,
    getNext,
    getNextAll,
    getCounts,
    deleteAll,
    sendNextFile
};
