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
 *   - MP3 aur 720p+ videos savetube CDN se aate hain (IP-independent, sab jagah chalte hain)
 *   - Kuch purane/low-res videos googlevideo.com URL dete hain jo IP-locked ho sakte hain
 *     → getVideo() me fallback: info se best available quality uthake dobara try
 */

const axios = require('axios');

const BASE = 'https://uzair-mtx-api-youtube.vercel.app/api/youtube/v2';
const UA   = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const QUALITY_ORDER = ['2160p', '1440p', '1080p', '720p', '480p', '360p', '240p', '144p'];

/** /info — video ki details + available qualities */
async function fetchInfo(url) {
    const res = await axios.get(`${BASE}/info`, {
        params: { url },
        timeout: 30000,
        headers: { 'User-Agent': UA }
    });
    if (!res.data?.success) throw new Error(res.data?.message || 'Info API failed');
    return res.data.result;
}

/** /download?quality= — video ka download link (fallback: nearest quality) */
async function fetchVideo(url, quality = '720p') {
    const res = await axios.get(`${BASE}/download`, {
        params: { url, quality },
        timeout: 60000,
        headers: { 'User-Agent': UA }
    });
    if (!res.data?.success || !res.data.result?.download_url) {
        throw new Error('Video API ne download link nahi diya');
    }
    return res.data.result; // { title, download_url, ext, quality, duration, thumbnail }
}

/** /mp3 — audio ka download link */
async function fetchAudio(url) {
    const res = await axios.get(`${BASE}/mp3`, {
        params: { url },
        timeout: 60000,
        headers: { 'User-Agent': UA }
    });
    if (!res.data?.success || !res.data.result?.download_url) {
        throw new Error('MP3 API ne download link nahi diya');
    }
    return res.data.result;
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
 * 1. Requested quality try karo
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

    throw new Error(lastErr?.message || 'Video download fail ho gaya');
}

/** Audio: URL → bytes */
async function getAudio(url) {
    const info = await fetchAudio(url);
    const buf  = await downloadBuffer(info.download_url, 240000);
    return { buffer: buf, title: info.title, ext: info.ext || 'mp3' };
}

module.exports = { fetchInfo, fetchVideo, fetchAudio, downloadBuffer, getVideo, getAudio, QUALITY_ORDER };
