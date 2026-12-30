/**
 * MongoDB file store — "own bye Naeem" file system
 * ------------------------------------------------
 * Database (default: naeem_bot) ke andar har format ka apna "folder"
 * (MongoDB collection) banta hai:
 *
 *   sip  -> collection "sip"
 *   hc   -> collection "hc"
 *   ziv  -> collection "ziv"
 *   dark -> collection "dark"
 *
 * Round-robin ka record "meta" collection mein rakha jata hai
 * (cursor_hc, cursor_sip, cursor_ziv, cursor_dark, cursor_all, seq)
 * takay ek hi file dobara na bheji jaye jab tak sab files ek dafa
 * na bhej di jayen.
 */

const { MongoClient } = require('mongodb');

const CATEGORIES = ['sip', 'hc', 'ziv', 'dark'];
const CAPTION    = 'own bye Naeem';
const MAX_SIZE   = 15 * 1024 * 1024; // 15 MB (MongoDB document limit 16MB)

let client = null;
let db     = null;

// ── Connection ─────────────────────────────────────────────────────────────

async function getDb() {
    if (db) return db;

    const url  = global.config?.mongodb?.url     || process.env.MONGODB_URL;
    const name = global.config?.mongodb?.database || process.env.MONGODB_DB || 'naeem_bot';

    if (!url) throw new Error('MongoDB URL missing — config.json → mongodb.url set karein');

    client = new MongoClient(url, { serverSelectionTimeoutMS: 10000 });
    await client.connect();
    db = client.db(name);
    return db;
}

// Connection reset (network error ke baad next call pe dobara connect hoga)
function reset() {
    try { if (client) client.close(); } catch {}
    client = null;
    db = null;
}

// ── Helpers ───────────────────────────────────────────────────────────────

async function nextSeq(d) {
    const meta = d.collection('meta');
    const r = await meta.findOneAndUpdate(
        { _id: 'seq' },
        { $inc: { n: 1 } },
        { upsert: true, returnDocument: 'after' }
    );
    const doc = r && r.n !== undefined ? r : (r && r.value);
    return doc ? doc.n : Math.floor(Math.random() * 1000000) + 2;
}

async function getCursor(d, id) {
    const doc = await d.collection('meta').findOne({ _id: `cursor_${id}` });
    return doc ? doc.next : 0;
}

async function setCursor(d, id, next) {
    await d.collection('meta').updateOne(
        { _id: `cursor_${id}` },
        { $set: { next } },
        { upsert: true }
    );
}

// ── Upload ────────────────────────────────────────────────────────────────

/**
 * File ko uske format ke folder (collection) mein save karta hai.
 * Wapas: { duplicate: true }  ya  { ok: true, count }
 */
async function saveFile(category, { filename, mimetype, dataBase64, size, uploadedBy }) {
    const d     = await getDb();
    const files = d.collection(category);

    // Same naam + same size = same file, dobara save na karein
    const dup = await files.findOne({ filenameLower: filename.toLowerCase(), size });
    if (dup) return { duplicate: true };

    const seq = await nextSeq(d);
    await files.insertOne({
        filename,
        filenameLower: filename.toLowerCase(),
        mimetype: mimetype || 'application/octet-stream',
        data: dataBase64,
        size,
        uploadedBy: uploadedBy || 'unknown',
        uploadedAt: new Date(),
        seq
    });

    const count = await files.countDocuments({});
    return { ok: true, count };
}

// ── Round-robin fetch (no repeat) ─────────────────────────────────────────

/**
 * Category ki agli file bhejta hai (round-robin).
 * Jo file ek dafa chali gayi wo dobara nahi aayegi jab tak
 * sab files ek dafa na chali jayen — phir cycle restart.
 */
async function getNext(category) {
    const d    = await getDb();
    const coll = d.collection(category);

    const cursor = await getCursor(d, category);
    let file = await coll.findOne({ seq: { $gte: cursor } }, { sort: { seq: 1 } });

    // Cycle complete — sab files chali gayin, shuru se restart
    if (!file) file = await coll.findOne({}, { sort: { seq: 1 } });

    if (!file) return null;

    await setCursor(d, category, file.seq + 1);
    return file;
}

/**
 * Sab formats (sip + hc + ziv + dark) ki mila jula round-robin —
 * same rule: koi file dobara nahi aayegi jab tak sab na chali jayen.
 */
async function getNextAll() {
    const d = await getDb();
    const cursor = await getCursor(d, 'all');

    let best = null;
    for (const cat of CATEGORIES) {
        const f = await d.collection(cat).findOne({ seq: { $gte: cursor } }, { sort: { seq: 1 } });
        if (f && (!best || f.seq < best.seq)) best = f;
    }
    if (!best) {
        for (const cat of CATEGORIES) {
            const f = await d.collection(cat).findOne({}, { sort: { seq: 1 } });
            if (f && (!best || f.seq < best.seq)) best = f;
        }
    }
    if (!best) return null;

    await setCursor(d, 'all', best.seq + 1);
    return best;
}

// ── Counts & delete ────────────────────────────────────────────────────────

async function getCounts() {
    const d = await getDb();
    const per = {};
    let total = 0;
    for (const cat of CATEGORIES) {
        const n = await d.collection(cat).countDocuments({});
        per[cat] = n;
        total  += n;
    }
    return { per, total };
}

/** Sab folders khali karta hai (files + counters + cursors) */
async function deleteAll() {
    const d      = await getDb();
    const counts = await getCounts();
    for (const cat of CATEGORIES) {
        try { await d.collection(cat).drop(); } catch {}
    }
    try { await d.collection('meta').deleteMany({}); } catch {}
    return counts;
}

// ── WhatsApp send helper ───────────────────────────────────────────────────

/**
 * Category ('sip' | 'hc' | 'ziv' | 'dark' | 'all') ki next file
 * WhatsApp pe bhejta hai — caption "own bye Naeem" ke sath,
 * file ka naam wahi rehta hai jo upload pe tha.
 */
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
    getDb,
    reset,
    saveFile,
    getNext,
    getNextAll,
    getCounts,
    deleteAll,
    sendNextFile
};
