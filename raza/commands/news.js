const { Jimp, JimpMime } = require('jimp');
const axios = require('axios');
const fs    = require('fs-extra');
const path  = require('path');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');

const BG_URL  = 'https://i.ibb.co/xsRjhY1/20250113-025520.png';
const BG_PATH = path.join(CACHE_DIR, 'news_bg_template.png');

async function getNewsBackground() {
    fs.ensureDirSync(CACHE_DIR);
    if (!fs.existsSync(BG_PATH)) {
        const res = await axios.get(BG_URL, { responseType: 'arraybuffer', timeout: 15000 });
        fs.writeFileSync(BG_PATH, Buffer.from(res.data));
    }
    return fs.readFileSync(BG_PATH);
}

async function getProfilePic(sock, jid) {
    try {
        const ppUrl = await sock.profilePictureUrl(jid, 'image');
        const res   = await axios.get(ppUrl, { responseType: 'arraybuffer', timeout: 10000 });
        return Buffer.from(res.data);
    } catch {
        // Generate a solid grey avatar — no dead external URL
        const img = new Jimp({ width: 470, height: 477, color: 0x808080FF });
        return await img.getBuffer('image/jpeg');
    }
}

module.exports.config = {
    name: 'news',
    version: '1.1.1',
    permission: 0,
    category: 'Fun',
    cooldowns: 5,
    prefix: true,
    description: 'Put your profile picture on Breaking News!'
};

module.exports.run = async function({ sock, msg }) {
    const jid       = msg.key.remoteJid;
    const senderJid = msg.key.participant || msg.key.remoteJid;

    const outPath = path.join(CACHE_DIR, `news_${Date.now()}.png`);

    try {
        const [bgBuf, avatarBuf] = await Promise.all([
            getNewsBackground(),
            getProfilePic(sock, senderJid)
        ]);

        const [bg, avatar] = await Promise.all([
            Jimp.read(bgBuf),
            Jimp.read(avatarBuf)
        ]);

        avatar.resize({ w: 470, h: 477 });
        bg.composite(avatar, 0, 107);

        const buffer = await bg.getBuffer(JimpMime.png);
        fs.writeFileSync(outPath, buffer);

        await sock.sendMessage(jid, {
            image: fs.readFileSync(outPath),
            caption: `${BORDER}\n\n${BOX}\n█  📰 𝐁𝐑𝐄𝐀𝐊𝐈𝐍𝐆 𝐍𝐄𝐖𝐒! 😱  █\n${BOX}`
        }, { quoted: msg });

        try { fs.unlinkSync(outPath); } catch {}

    } catch (e) {
        console.error('[News error]', e.message);
        try { if (fs.existsSync(outPath)) fs.unlinkSync(outPath); } catch {}
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐍𝐞𝐰𝐬 𝐢𝐦𝐚𝐠𝐞 𝐛𝐚𝐧𝐚𝐧𝐞 𝐦𝐞𝐢𝐧 𝐞𝐫𝐫𝐨𝐫: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
