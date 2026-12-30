const axios = require('axios');
const fs    = require('fs-extra');
const path  = require('path');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');
const API_KEY   = 'raza_vCNgoUaNiWvUXgQAy1qIxtgEpu7L6q6J';

module.exports.config = {
    name: 'tiktok',
    version: '1.0',
    permission: 0,
    category: 'Media',
    cooldowns: 15,
    prefix: true,
    description: 'Search TikTok and send a random video. Usage: .tiktok <search query>'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid = msg.key.remoteJid;

    const query = args.join(' ').trim();
    if (!query) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ℹ️ 𝐔𝐬𝐚𝐠𝐞: .𝐭𝐢𝐤𝐭𝐨𝐤 <𝐬𝐞𝐚𝐫𝐜𝐡 𝐪𝐮𝐞𝐫𝐲>  █\n${BOX}\n𝐄𝐱𝐚𝐦𝐩𝐥𝐞: .𝐭𝐢𝐤𝐭𝐨𝐤 𝐔𝐫𝐝𝐮 𝐩𝐨𝐞𝐭𝐫𝐲\n${BOX}`
        }, { quoted: msg });
    }

    await sock.sendMessage(jid, {
        text: `${BORDER}\n\n${BOX}\n█  🔍 𝐒𝐞𝐚𝐫𝐜𝐡𝐢𝐧𝐠 𝐓𝐢𝐤𝐓𝐨𝐤: ${query}...  █\n${BOX}`
    }, { quoted: msg });

    fs.ensureDirSync(CACHE_DIR);

    try {
        const searchRes = await axios.get(
            `https://api.kraza.qzz.io/search/tiktok?q=${encodeURIComponent(query)}&apikey=${API_KEY}`,
            { timeout: 20000 }
        );

        const results = searchRes.data?.result || [];
        if (!results.length) throw new Error('No TikTok results found');

        const video   = results[Math.floor(Math.random() * Math.min(results.length, 10))];
        const title   = video.title || query;
        const playUrl = video.play || video.wmplay;

        if (!playUrl) throw new Error('No video URL in search result');

        await sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ⬇️ 𝐃𝐨𝐰𝐧𝐥𝐨𝐚𝐝𝐢𝐧𝐠...  █\n${BOX}`
        });

        const filePath = path.join(CACHE_DIR, `tiktok_${Date.now()}.mp4`);
        const dl = await axios.get(playUrl, {
            responseType: 'arraybuffer',
            timeout: 180000,
            maxRedirects: 10,
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
        });
        fs.writeFileSync(filePath, Buffer.from(dl.data));

        await sock.sendMessage(jid, {
            video: fs.readFileSync(filePath),
            mimetype: 'video/mp4',
            caption: `${BORDER}\n\n${BOX}\n█  🎵 ${title}  █\n${BOX}`
        }, { quoted: msg });

        try { fs.unlinkSync(filePath); } catch {}

    } catch (e) {
        console.log('[TikTok error]', e.message);
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐓𝐢𝐤𝐓𝐨𝐤 𝐟𝐚𝐢𝐥𝐞𝐝: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
