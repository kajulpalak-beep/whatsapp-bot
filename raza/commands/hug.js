const axios = require('axios');
const fs    = require('fs-extra');
const path  = require('path');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');

const GIFS = [
    'https://i.ibb.co/fd7Mdcty/498f883bd8e8.gif',
    'https://i.ibb.co/Zz7nrMmx/454277806586.gif',
    'https://i.ibb.co/JRCM9FW0/31f5d36439b6.gif',
    'https://i.ibb.co/FLLQ8GQ6/24d2b65278ae.gif'
];

const MESSAGES = [
    'gets a warm hug! 🤗 You are so lovely! 💖',
    'gets a heartfelt hug! 🫂 Stay blessed! 🌟',
    'gets a loving hug! 🤗 You are so special! ✨',
    'gets a caring hug! 🫂 Stay happy always! 🌸'
];

module.exports.config = {
    name: 'hug',
    version: '2.1',
    permission: 0,
    category: 'Love',
    cooldowns: 5,
    prefix: true,
    description: 'Hug the tagged person 🤗. Usage: .hug @person'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;

    const mentionedJids = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

    if (!mentionedJids.length) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐏𝐥𝐞𝐚𝐬𝐞 𝐭𝐚𝐠 𝐬𝐨𝐦𝐞𝐨𝐧𝐞 𝐭𝐨 𝐡𝐮𝐠! 🤗  █\n${BOX}`
        }, { quoted: msg });
    }

    const targetJid = mentionedJids[0];
    const targetNum = targetJid.replace('@s.whatsapp.net', '');
    const romMsg    = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
    const gifUrl    = GIFS[Math.floor(Math.random() * GIFS.length)];

    const msgBody = `${BORDER}\n\n${BOX}\n█  🤗 @${targetNum} ${romMsg}  █\n${BOX}`; // romMsg already in English

    fs.ensureDirSync(CACHE_DIR);
    const filePath = path.join(CACHE_DIR, `hug_${Date.now()}.gif`);

    try {
        const res = await axios.get(gifUrl, {
            responseType: 'arraybuffer',
            timeout: 30000,
            maxRedirects: 10,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                Referer: 'https://ibb.co/',
                Accept: 'image/gif,image/*,*/*;q=0.8'
            }
        });
        fs.writeFileSync(filePath, Buffer.from(res.data));

        await sock.sendMessage(jid, {
            image: fs.readFileSync(filePath),
            caption: msgBody,
            mentions: [targetJid]
        }, { quoted: msg });

        try { fs.unlinkSync(filePath); } catch {}

    } catch (e) {
        console.log('[Hug error]', e.message);
        try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch {}
        return sock.sendMessage(jid, {
            text: msgBody,
            mentions: [targetJid]
        }, { quoted: msg });
    }
};
