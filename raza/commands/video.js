const axios = require('axios');
const fs    = require('fs-extra');
const path  = require('path');
const yts   = require('yt-search');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');
const API_KEY   = 'raza_vCNgoUaNiWvUXgQAy1qIxtgEpu7L6q6J';

module.exports.config = {
    name: 'video',
    version: '3.2',
    permission: 0,
    category: 'Media',
    cooldowns: 15,
    prefix: true,
    description: 'Download YouTube video. Usage: .video <title or URL>'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid = msg.key.remoteJid;

    if (!args.length) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Usage: .video <title or URL>  █\n${BOX}`
        }, { quoted: msg });
    }

    let ytUrl = args[0];
    let title = args.join(' ');

    if (!ytUrl.match(/youtu/)) {
        try {
            const r = await yts(args.join(' '));
            const v = r.videos[0];
            if (!v) throw new Error('No results found');
            ytUrl = v.url;
            title = v.title;
        } catch (e) {
            return sock.sendMessage(jid, {
                text: `${BORDER}\n\n${BOX}\n█  ❌ Video not found: ${e.message}  █\n${BOX}`
            }, { quoted: msg });
        }
    }

    fs.ensureDirSync(CACHE_DIR);
    const filePath = path.join(CACHE_DIR, `video_${Date.now()}.mp4`);

    try {
        const encUrl = encodeURIComponent(ytUrl);
        const apiRes = await axios.get(
            `https://api.kraza.qzz.io/download/ytdl?url=${encUrl}&apikey=${API_KEY}`,
            { timeout: 30000 }
        );

        if (!apiRes.data?.status || !apiRes.data?.result?.mp4) {
            throw new Error('API did not return a download link');
        }

        title = apiRes.data.result.title || title;
        const mp4Url = apiRes.data.result.mp4;

        const dl = await axios.get(mp4Url, {
            responseType: 'arraybuffer',
            timeout: 300000,
            maxRedirects: 10,
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
        });
        fs.writeFileSync(filePath, Buffer.from(dl.data));

        await sock.sendMessage(jid, {
            video: fs.readFileSync(filePath),
            mimetype: 'video/mp4',
            caption: `${BORDER}\n\n${BOX}\n█  🎬 ${title}  █\n${BOX}`
        }, { quoted: msg });

        try { fs.unlinkSync(filePath); } catch {}

    } catch (e) {
        try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch {}
        console.log('[Video error]', e.message);
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Download failed: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
