/**
 * ytApi — Amir Railway YouTube API client
 * --------------------------------------
 * Base: https://amir-api-production.up.railway.app/api
 *
 * Endpoints:
 *   /info?url=LINK       → title, duration, thumbnail + har quality ka size/download_url
 *   /download?url=LINK&720   → 720p MP4 (video+audio merged) — DIRECT FILE
 *   /download?url=LINK&audio → M4A audio
 *   Qualities: 1080, 720, 480, 360, 240, 144, best, audio, opus
 *   (jo quality video me nahi hogi, API best-available pe fall back karti hai)
 *
 * Design (Render free 512MB ke liye):
 *   - SAB STREAMING (downloadToFile) — file seedha disk pe, RAM ~zero
 *   - Concurrency limiter: ek waqt me max 2 downloads (OOM guard)
 *   - maxBytes caps: video 80MB, audio 25MB — barhi file pe abort + fallback
 */

const axios  = require('axios');
const fs     = require('fs-extra');
const { pipeline } = require('stream/promises');
const { Transform } = require('stream');

const BASE = 'https://amir-api-production.up.railway.app/api';
const UA   = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const VIDEO_QUALITIES = ['2160', '1440', '1080', '720', '480', '360', '240', '144'];
const MAX_VIDEO_BYTES = 80 * 1024 * 1024;  // 80MB (WhatsApp doc limit ~100MB, RAM-safe)
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;  // 25MB

/**
 * yt-search (npm) — timeout wrapper ke sath.
 * yt-search kabhi kabhi YouTube rate-limit pe hang ho jata hai (koi built-in
 * timeout nahi) — poore bot ko freeze kar deta tha. Is wrapper me 20s hard
 * timeout hai. YTS_INSTANCE lazy init hota hai (RAM bachane ke liye startup
 * pe load nahi).
 */
let YTS_INSTANCE = null;

async function searchYouTube(query, timeoutMs = 20000) {
    if (!YTS_INSTANCE) YTS_INSTANCE = require('yt-search');
    const searchFn = YTS_INSTANCE.default || YTS_INSTANCE;

    let timer = null;
    try {
        return await Promise.race([
            searchFn(query),
            new Promise((_, rej) => {
                timer = setTimeout(() => rej(new Error('Search timeout — dobara try karein')), timeoutMs);
            })
        ]);
    } finally {
        if (timer) clearTimeout(timer);
    }
}

// ── Concurrency limiter (Render free = 512MB RAM) ─────────────────────────
const MAX_CONCURRENT_DL = 2;
let activeDownloads = 0;
const waitQueue = [];

function acquireSlot() {
    if (activeDownloads < MAX_CONCURRENT_DL) { activeDownloads++; return Promise.resolve(); }
    return new Promise(resolve => waitQueue.push(resolve));
}
function releaseSlot() {
    activeDownloads--;
    const next = waitQueue.shift();
    if (next) { activeDownloads++; next(); }
}

/** /info — video details + formats (sizes ke sath) */
async function fetchInfo(url) {
    const res = await axios.get(`${BASE}/info?url=${encodeURIComponent(url)}`, {
        timeout: 30000,
        headers: { 'User-Agent': UA }
    });
    if (!res.data?.ok || !res.data?.video) {
        throw new Error(res.data?.error || 'Info API fail hui');
    }
    return {
        title:      res.data.video.title,
        duration:   res.data.video.duration_sec,
        thumbnail:  res.data.video.thumbnail,
        formats:    Array.isArray(res.data.formats) ? res.data.formats : []
    };
}

/** Quality ke hisaab se seedha download URL banata hai */
function buildDownloadUrl(url, quality) {
    return `${BASE}/download?url=${encodeURIComponent(url)}&${quality}`;
}

/**
 * STREAMING download — file seedha disk pe (RAM-safe).
 * maxBytes cross ho to abort + clean error (jaldi fail = jaldi fallback).
 */
async function downloadToFile(downloadUrl, filePath, { maxBytes = MAX_VIDEO_BYTES, timeoutMs = 300000 } = {}) {
    await acquireSlot();
    try {
        const res = await axios.get(downloadUrl, {
            responseType: 'stream',
            timeout: timeoutMs,
            maxRedirects: 10,
            headers: { 'User-Agent': UA }
        });

        let bytes = 0;
        let tooBig = false;
        const counter = new Transform({
            transform(chunk, enc, cb) {
                bytes += chunk.length;
                if (bytes > maxBytes) {
                    tooBig = true;
                    cb(new Error(`FILE_TOO_BIG_${Math.round(bytes / (1024 * 1024))}MB`), null);
                    this.destroy();
                    return;
                }
                cb(null, chunk);
            }
        });

        try {
            await pipeline(res.data, counter, fs.createWriteStream(filePath));
        } catch (e) {
            try { await fs.unlink(filePath); } catch {}
            if (tooBig) throw new Error(`File limit se bari hai (>${Math.round(maxBytes / (1024 * 1024))}MB)`);
            throw e;
        }

        if (bytes === 0) {
            try { await fs.unlink(filePath); } catch {}
            throw new Error('Downloaded file empty hai');
        }
        return bytes;
    } finally {
        releaseSlot();
    }
}

/**
 * Video: URL + quality → file (STREAMING).
 * Fallback: file limit cross ho ya download fail ho → neeche wali quality try.
 */
async function downloadVideoToFile(url, quality, filePath, { knownBytes = null } = {}) {
    // Agar size pehle se pata hai aur limit se bara hai → seedha lower quality
    let q = quality;
    if (knownBytes && knownBytes > MAX_VIDEO_BYTES) {
        q = stepDownQuality(quality);
        if (!q) throw new Error('Video ki sab se choti quality bhi 80MB se bari hai');
    }

    const order = [q, ...stepDownChain(q)];
    let lastErr = null;

    for (const cur of order) {
        if (!cur) continue;
        try {
            await downloadToFile(buildDownloadUrl(url, cur), filePath);
            return { filePath, quality: cur };
        } catch (e) {
            lastErr = e;
            try { await fs.unlink(filePath); } catch {}
            // Non-size errors (network/timeout) pe bhi lower quality try karo
        }
    }

    const msg = String(lastErr?.message || 'Video download fail ho gaya');
    if (/FILE_TOO_BIG|File limit/i.test(msg)) {
        throw new Error('Video bohat bari hai (80MB+) — chhoti quality chunein');
    }
    if (/timeout/i.test(msg)) {
        throw new Error('API bohat slow hai (timeout) — thodi der baad try karein');
    }
    throw new Error(msg);
}

/** Quality step-down: '720' → '480' → '360' ... (WhatsApp + RAM-friendly) */
function stepDownQuality(q) {
    const i = VIDEO_QUALITIES.indexOf(String(q));
    if (i === -1 || i >= VIDEO_QUALITIES.length - 1) return null;
    return VIDEO_QUALITIES[i + 1];
}

function stepDownChain(q) {
    const chain = [];
    let cur = q;
    while ((cur = stepDownQuality(cur))) chain.push(cur);
    return chain;
}

/** Audio: URL → M4A file (STREAMING) */
async function downloadAudioToFile(url, filePath) {
    try {
        await downloadToFile(buildDownloadUrl(url, 'audio'), filePath, { maxBytes: MAX_AUDIO_BYTES, timeoutMs: 240000 });
        return { filePath, ext: 'm4a', mimetype: 'audio/mp4' };
    } catch (e) {
        try { await fs.unlink(filePath); } catch {}
        const msg = String(e.message || '');
        if (/FILE_TOO_BIG|File limit/i.test(msg)) {
            throw new Error('Audio file bohat bari hai (25MB+) — ye song support nahi');
        }
        if (/timeout/i.test(msg)) {
            throw new Error('API bohat slow hai (timeout) — thodi der baad try karein');
        }
        throw e;
    }
}

/** bytes ko human-readable size me convert */
function fmtSize(bytes) {
    if (!bytes || bytes <= 0) return '';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

module.exports = {
    fetchInfo,
    searchYouTube,
    buildDownloadUrl,
    downloadToFile,
    downloadVideoToFile,
    downloadAudioToFile,
    stepDownQuality,
    stepDownChain,
    fmtSize,
    VIDEO_QUALITIES,
    MAX_VIDEO_BYTES,
    MAX_AUDIO_BYTES
};
