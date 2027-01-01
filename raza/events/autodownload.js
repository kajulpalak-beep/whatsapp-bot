const fs      = require('fs-extra');
const path    = require('path');
const ytFlow  = require('../../system/ytFlow.js');
const ttApi   = require('../../system/ttApi.js');

const CACHE_DIR = path.join(process.cwd(), 'cache');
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
    try {
        const info = await ttApi.fetchInfo(url);
        const label = info.nickname || info.username || 'TikTok';

        // Slideshow post — images bhejo
        if (info.type === 'image' && info.images?.length) {
            const stamp = Date.now();
            const dir = path.join(CACHE_DIR, `autodl_tt_imgs_${stamp}`);
            const { paths } = await ttApi.downloadImages(url, dir, 'tt');
            await sock.sendMessage(jid, {
                text: `${BORDER}\n\n${BOX}\n█  🖼 ${label} — ${paths.length} photos  █\n${BOX}`
            }, { quoted: msg });
            for (const p of paths) {
                await sock.sendMessage(jid, { image: { url: p } }).catch(() => {});
                try { fs.unlinkSync(p); } catch {}
            }
            try { fs.rmdirSync(dir); } catch {}
            return;
        }

        // Video post — no-watermark MP4
        const filePath = path.join(CACHE_DIR, `autodl_tt_${Date.now()}.mp4`);
        const { info: vinfo } = await ttApi.downloadVideo(url, filePath);

        await sock.sendMessage(jid, {
            video: { url: filePath },
            mimetype: 'video/mp4',
            caption: `${BORDER}\n\n${BOX}\n█  🎬 ${vinfo.nickname || vinfo.username || label}  █\n█  📱 TikTok • No Watermark  █\n${BOX}`
        }, { quoted: msg });

        try { fs.unlinkSync(filePath); } catch {}
    } catch (e) {
        console.log('[AutoDL TT error]', e.message);
    }
}
