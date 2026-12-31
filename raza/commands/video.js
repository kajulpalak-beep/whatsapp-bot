const fs    = require('fs-extra');
const path  = require('path');
const yts   = require('yt-search');
const ytApi = require('../../system/ytApi.js');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');

// WhatsApp video ~64MB limit — isse bari file document ban ke jati hai
const VIDEO_LIMIT = 60 * 1024 * 1024;

module.exports.config = {
    name: 'video',
    version: '5.0',
    permission: 0,
    category: 'Media',
    cooldowns: 15,
    prefix: true,
    description: 'Download YouTube video. Usage: .video <title or URL> [144p-2160p]'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid = msg.key.remoteJid;

    if (!args.length) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Usage: .video <title or URL> [quality]  █\n${BOX}`
        }, { quoted: msg });
    }

    // Quality arg detect karo (e.g. ".video song name 1080p")
    const argsCopy = [...args];
    let quality = '720p';
    const last = argsCopy[argsCopy.length - 1]?.toLowerCase();
    if (last && /^\d{3,4}p$/.test(last)) {
        quality = last;
        argsCopy.pop();
    }
    if (!argsCopy.length) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Usage: .video <title or URL> [quality]  █\n${BOX}`
        }, { quoted: msg });
    }

    let ytUrl = argsCopy[0];
    let title = argsCopy.join(' ');

    if (!ytUrl.match(/youtu/)) {
        try {
            const r = await yts(argsCopy.join(' '));
            const v = r.videos[0];
            if (!v) throw new Error('No results found');
            ytUrl  = v.url;
            title  = v.title;
        } catch (e) {
            return sock.sendMessage(jid, {
                text: `${BORDER}\n\n${BOX}\n█  ❌ Video not found: ${e.message}  █\n${BOX}`
            }, { quoted: msg });
        }
    }

    await fs.ensureDir(CACHE_DIR);
    const filePath = path.join(CACHE_DIR, `video_${Date.now()}.mp4`);

    try {
        // ── STREAMING download (RAM-safe — bot freeze/OOM fix) ──
        const { title: apiTitle, quality: gotQuality } = await ytApi.getVideoToFile(ytUrl, filePath, quality);
        if (apiTitle) title = apiTitle;

        const size = (await fs.stat(filePath)).size;

        if (size > VIDEO_LIMIT) {
            // Bari file — document ke tor pe bhejo (video preview ki jagah)
            await sock.sendMessage(jid, {
                document: { url: filePath },
                fileName: `${title}.mp4`,
                mimetype: 'video/mp4',
                caption: `${BORDER}\n\n${BOX}\n█  🎬 ${title}  █\n█  📹 ${gotQuality || quality}  █\n${BOX}`
            }, { quoted: msg });
        } else {
            // { url: filePath } — Baileys khud file stream karta hai,
            // humara readFileSync (event loop blocker) kahin nahi hai
            await sock.sendMessage(jid, {
                video: { url: filePath },
                mimetype: 'video/mp4',
                caption: `${BORDER}\n\n${BOX}\n█  🎬 ${title}  █\n█  📹 ${gotQuality || quality}  █\n${BOX}`
            }, { quoted: msg });
        }

        try { await fs.unlink(filePath); } catch {}

    } catch (e) {
        try { if (await fs.pathExists(filePath)) await fs.unlink(filePath); } catch {}
        console.log('[Video error]', e.message);
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Download failed: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
