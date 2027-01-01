/**
 * ttApi — TikTok downloader client (anabot.my.id)
 * ------------------------------------------------
 * Endpoint:
 *   GET https://anabot.my.id/api/download/tiktok?url=<LINK>&apikey=freeApikey
 *
 * Response (tested 1 Jan 2027):
 *   { success, data: { result: {
 *       type: 'video' | 'image',
 *       username, nickname, description,
 *       nowatermark, watermark, video,   — video CDN URLs (no-wm best)
 *       audio, music,                    — MP3 CDN URL
 *       images: [...]                    — slideshow photos (image posts)
 *   }}}
 *
 * CDN (fastdl.muscdn.app) super fast hai (2.6MB video 0.4s me aayi).
 * Sab STREAMING — RAM-safe (healthGuard/OOM lessons applied).
 */

const axios  = require('axios');
const fs     = require('fs-extra');
const { pipeline } = require('stream/promises');
const { Transform } = require('stream');

const BASE    = 'https://anabot.my.id/api/download/tiktok';
const API_KEY = 'freeApikey';
const UA      = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const MAX_VIDEO_BYTES = 80 * 1024 * 1024;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

/** TikTok info fetch (video/audio/images URLs + creator info) */
async function fetchInfo(url) {
    const res = await axios.get(BASE, {
        params: { url, apikey: API_KEY },
        timeout: 45000,
        headers: { 'User-Agent': UA, 'accept': 'application/json' }
    });
    const r = res.data;
    if (!r?.success || !r?.data?.result) {
        throw new Error(r?.error || 'TikTok API fail hui');
    }
    const result = r.data.result;
    return {
        type:       result.type || 'video',
        username:   result.username || '',
        nickname:   result.nickname || '',
        description: result.description || '',
        videoUrl:   result.nowatermark || result.video || result.watermark || '',
        audioUrl:   result.audio || result.music || '',
        images:     Array.isArray(result.images) ? result.images : []
    };
}

/** STREAMING download (RAM-safe) — ytApi.downloadToFile jaisa */
async function downloadToFile(downloadUrl, filePath, { maxBytes = MAX_VIDEO_BYTES, timeoutMs = 180000 } = {}) {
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
                cb(new Error('FILE_TOO_BIG'), null);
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
}

/** TikTok video → file (no-watermark) */
async function downloadVideo(url, filePath) {
    const info = await fetchInfo(url);
    if (!info.videoUrl) {
        if (info.images?.length) throw new Error('Ye photo/slideshow post hai — .tiktok <url> se images aati hain');
        throw new Error('Is post me video nahi mili');
    }
    await downloadToFile(info.videoUrl, filePath, { maxBytes: MAX_VIDEO_BYTES });
    return { filePath, info };
}

/** TikTok audio (MP3) → file */
async function downloadAudio(url, filePath) {
    const info = await fetchInfo(url);
    if (!info.audioUrl) throw new Error('Is post me audio nahi mili');
    await downloadToFile(info.audioUrl, filePath, { maxBytes: MAX_AUDIO_BYTES, timeoutMs: 120000 });
    return { filePath, info };
}

/** TikTok slideshow images → files (sab download karke paths return) */
async function downloadImages(url, dirPath, baseName) {
    const info = await fetchInfo(url);
    if (!info.images?.length) throw new Error('Ye photo post nahi hai');
    await fs.ensureDir(dirPath);

    const paths = [];
    for (let i = 0; i < Math.min(info.images.length, 12); i++) { // max 12 images
        const p = `${dirPath}/${baseName}_${i + 1}.jpg`;
        try {
            await downloadToFile(info.images[i], p, { maxBytes: MAX_IMAGE_BYTES, timeoutMs: 60000 });
            paths.push(p);
        } catch {} // ek image fail ho to baaki bhejo
    }
    if (!paths.length) throw new Error('Images download nahi ho payin');
    return { paths, info };
}

module.exports = {
    fetchInfo,
    downloadToFile,
    downloadVideo,
    downloadAudio,
    downloadImages,
    MAX_VIDEO_BYTES,
    MAX_AUDIO_BYTES
};
