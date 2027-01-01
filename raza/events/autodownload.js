const axios = require('axios');
const fs    = require('fs-extra');
const path  = require('path');
const ytFlow = require('../../system/ytFlow.js');

const CACHE_DIR = path.join(process.cwd(), 'cache');
const API_KEY   = 'raza_vCNgoUaNiWvUXgQAy1qIxtgEpu7L6q6J'; // sirf TikTok ke liye
const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';

const recentUrls = new Set();

function extractUrl(text) {
    const ytMatch = text.match(/(?:https?:\/\/)?(?:www\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/i);
    if (ytMatch) return { type: 'youtube', url: ytMatch[0].startsWith('http') ? ytMatch[0] : 'https://' + ytMatch[0] };

    const ttMatch = text.match(/https?:\/\/(?:www\.|vm\.|m\.)?tiktok\.com\/[\w\/@.\-?=&%#]+/i);
    if (ttMatch) return { type: 'tiktok', url: ttMatch[0] };

    return null;
}

module.exports.config = {
    name: 'autodownload',
    version: '2.0',
    type: 'message',
    description: 'YouTube links pe format prompt + TikTok auto-download'
};

module.exports.run = async function({ sock, event, botid }) {
    try {
        const msg    = event?.messages?.[0] || event;
        const jid    = msg?.key?.remoteJid;
        const sender = msg?.key?.participant || msg?.key?.remoteJid || '';

        if (!jid || !jid.endsWith('@g.us')) return;

        const botJid = String(botid) + '@s.whatsapp.net';
        if (sender === botJid || String(sender).includes(String(botid))) return;

        const body = msg?.message?.conversation ||
                     msg?.message?.extendedTextMessage?.text || '';

        if (!body || typeof body !== 'string') return;

        const detected = extractUrl(body.trim());
        if (!detected) return;

        // Sirf URL-dominant message pe trigger (normal baat-cheet me URL aaye to ignore)
        const stripped = body.trim().replace(detected.url, '').trim();
        if (stripped.length > 30) return;

        const urlKey = `${jid}_${detected.url}`;
        if (recentUrls.has(urlKey)) return;
        recentUrls.add(urlKey);
        setTimeout(() => recentUrls.delete(urlKey), 30000);

        if (detected.type === 'youtube') {
            // ── NAYA FLOW: pehle format poocho, user chune to download ──
            await handleYouTube(sock, detected.url, jid, msg, botid, sender);
        } else if (detected.type === 'tiktok') {
            await handleTikTok(sock, detected.url, jid, msg);
        }

    } catch (e) {
        console.log('[AutoDownload error]', e.message);
    }
};

async function handleYouTube(sock, url, jid, msg, botid, sender) {
    try {
        // Info fetch + format prompt (ytformat event reply sambhalega)
        await ytFlow.askFormat(sock, jid, botid, sender, url, {});
    } catch (e) {
        console.log('[AutoDL YT error]', e.message);
    }
}

async function handleTikTok(sock, url, jid, msg) {
    const filePath = path.join(CACHE_DIR, `autodl_tt_${Date.now()}.mp4`);
    try {
        const encUrl = encodeURIComponent(url);
        const apiRes = await axios.get(
            `https://api.kraza.qzz.io/download/tiktok?url=${encUrl}&apikey=${API_KEY}`,
            { timeout: 30000 }
        );
        if (!apiRes.data?.status || !apiRes.data?.result?.video_nowm) throw new Error('No TikTok video URL');

        const videoUrl = apiRes.data.result.video_nowm;
        const title    = apiRes.data.result.title || 'TikTok Video';

        const dl = await axios.get(videoUrl, {
            responseType: 'arraybuffer', timeout: 180000, maxRedirects: 10,
            headers: { 'User-Agent': 'Mozilla/5.0' }
        });
        fs.writeFileSync(filePath, Buffer.from(dl.data));

        await sock.sendMessage(jid, {
            video: { url: filePath },
            mimetype: 'video/mp4',
            caption: `${BORDER}\n\n${BOX}\n█  🎵 ${title}  █\n${BOX}`
        }, { quoted: msg });

        try { fs.unlinkSync(filePath); } catch {}
    } catch (e) {
        try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch {}
        console.log('[AutoDL TT error]', e.message);
    }
}
