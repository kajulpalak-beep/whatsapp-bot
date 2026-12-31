/**
 * ytApi — Mtx YouTube API v2 client
 * --------------------------------
 * Base: https://uzair-mtx-api-youtube.vercel.app
 *
 * Endpoints (sab JSON dete hain):
 *   /api/youtube/v2/info?url=LINK                     → title, duration, thumbnail, qualities
 *   /api/youtube/v2/download?url=LINK&quality=720p    → best video download_url
 *   /api/youtube/v2/mp3?url=LINK                      → mp3 download_url
 *
 * Tested (Dec 2026):
 *   - Jab API ka upstream (savetube) theek ho to MP3/720p videos perfectly chalte hain
 *   - Upstream kabhi kabhi slow/down hota hai (hang ya HTTP 500
 *     "download link nahi ban saka") → isliye har call RETRY hoti hai
 *     (3 attempts, 4s gap) transient failures pakarne ke liye
 *   - Kuch purane/low-res videos googlevideo.com URL dete hain jo IP-locked ho sakte hain
 *     → getVideo() me fallback: info se best available quality uthake dobara try
 */

const axios = require('axios');

const BASE = 'https://uzair-mtx-api-youtube.vercel.app/api/youtube/v2';
const UA   = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const QUALITY_ORDER = ['2160p', '1440p', '1080p', '720p', '480p', '360p', '240p', '144p'];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/**
 * Retry wrapper — API upstream transient failures ke liye.
 * Har attempt pe: timeout + network error + HTTP 500 "link nahi bana" retry hota hai.
 */
async function withRetry(fn, attempts = 3, delayMs = 4000, label = 'API') {
    let lastErr = null;
    for (let i = 1; i <= attempts; i++) {
        try {
            return await fn();
        } catch (e) {
            lastErr = e;
            const msg = String(e.message || '');
            const retryable = /timeout|ECONN|EAI_AGAIN|ENOTFOUND|5\d\d|link nahi|network/i.test(msg);
            if (i < attempts && retryable) {
                await sleep(delayMs * i); // halka backoff: 4s, 8s
                continue;
            }
            throw e;
        }
    }
    throw lastErr;
}

/** Ek endpoint call karo + success check (500 pe descriptive error) */
async function callEndpoint(path, params, timeoutMs) {
    const res = await axios.get(`${BASE}${path}`, {
        params,
        timeout: timeoutMs,
        headers: { 'User-Agent': UA }
    });
    const d = res.data;
    if (!d?.success || !d?.result) {
        throw new Error(d?.error || `${path} API fail hui`);
    }
    return d.result;
}

/** /info — video ki details + available qualities */
async function fetchInfo(url) {
    return withRetry(() => callEndpoint('/info', { url }, 45000), 2, 3000, 'info');
}

/** /download?quality= — video ka download link (fallback: nearest quality) */
async function fetchVideo(url, quality = '720p') {
    const r = await withRetry(
        () => callEndpoint('/download', { url, quality }, 60000),
        3, 4000, 'download'
    );
    if (!r.download_url) throw new Error('Video API ne download link nahi diya');
    return r; // { title, download_url, ext, quality, duration, thumbnail }
}

/** /mp3 — audio ka download link */
async function fetchAudio(url) {
    const r = await withRetry(
        () => callEndpoint('/mp3', { url }, 60000),
        3, 4000, 'mp3'
    );
    if (!r.download_url) throw new Error('MP3 API ne download link nahi diya');
    return r;
}

/** CDN link se file bytes download karo (redirects + UA ke sath) */
async function downloadBuffer(downloadUrl, timeoutMs = 300000) {
    const dl = await axios.get(downloadUrl, {
        responseType: 'arraybuffer',
        timeout: timeoutMs,
        maxRedirects: 10,
        headers: { 'User-Agent': UA }
    });
    const buf = Buffer.from(dl.data);
    if (!buf.length) throw new Error('Downloaded file empty hai');
    return buf;
}

/**
 * Video: URL → bytes (smart fallback ke sath)
 * 1. Requested quality try karo (3 retries ke sath)
 * 2. googlevideo URL fail ho (403/IP-lock) ya link na mile → info se
 *    best available quality pick karke dobara try
 */
async function getVideo(url, quality = '720p') {
    let lastErr = null;

    // Attempt 1: requested quality
    try {
        const info = await fetchVideo(url, quality);
        const buf  = await downloadBuffer(info.download_url);
        return { buffer: buf, title: info.title, quality: info.quality, ext: info.ext || 'mp4' };
    } catch (e) {
        lastErr = e;
    }

    // Attempt 2: info se best available quality (requested se neeche wali best)
    try {
        const info = await fetchInfo(url);
        const wanted = QUALITY_ORDER.indexOf(quality);
        const from = wanted === -1 ? QUALITY_ORDER.indexOf('720p') : wanted;
        const candidates = QUALITY_ORDER.slice(from).concat(QUALITY_ORDER.slice(0, from).reverse());
        for (const q of candidates) {
            if (!info.qualities?.[q]) continue;
            try {
                const v = await fetchVideo(url, q);
                const buf = await downloadBuffer(v.download_url);
                return { buffer: buf, title: v.title || info.title, quality: v.quality || q, ext: v.ext || 'mp4' };
            } catch (e) {
                lastErr = e;
            }
        }
    } catch (e) {
        lastErr = e;
    }

    const msg = String(lastErr?.message || 'Video download fail ho gaya');
    if (/timeout/i.test(msg)) {
        throw new Error('API bohat slow hai (timeout) — thodi der baad dobara try karein');
    }
    if (/link nahi|5\d\d/i.test(msg)) {
        throw new Error('API ne abhi link nahi bana saka — thodi der baad dobara try karein');
    }
    throw new Error(msg);
}

/** Audio: URL → bytes (3 retries ke sath) */
async function getAudio(url) {
    try {
        const info = await fetchAudio(url);
        const buf  = await downloadBuffer(info.download_url, 240000);
        return { buffer: buf, title: info.title, ext: info.ext || 'mp3' };
    } catch (e) {
        const msg = String(e.message || '');
        if (/timeout/i.test(msg)) {
            throw new Error('API bohat slow hai (timeout) — thodi der baad dobara try karein');
        }
        if (/link nahi|5\d\d/i.test(msg)) {
            throw new Error('API ne abhi link nahi bana saka — thodi der baad dobara try karein');
        }
        throw e;
    }
}

module.exports = { fetchInfo, fetchVideo, fetchAudio, downloadBuffer, getVideo, getAudio, QUALITY_ORDER };
