const { Jimp } = require('jimp');
const axios    = require('axios');
const fs       = require('fs-extra');
const path     = require('path');

const BORDER    = '❂━━❂━━❂━━❂━━❂';
const CACHE_DIR = path.join(process.cwd(), 'cache', 'canvas');

const templateUrl  = 'https://i.ibb.co/zTSMNfhW/bb84c4de0b9c.jpg';
const templatePath = path.join(CACHE_DIR, 'pair4_template.png');

const romanticMessages = [
    '𝐓𝐮𝐦 𝐦𝐞𝐫𝐢 𝐳𝐢𝐧𝐝𝐚𝐠𝐢 𝐤𝐚 𝐬𝐛 𝐬𝐞 𝐤𝐡𝐨𝐨𝐛𝐬𝐮𝐫𝐚𝐭 𝐬𝐚𝐩𝐧𝐚 𝐡𝐨 💕',
    '𝐌𝐨𝐡𝐚𝐛𝐛𝐚𝐭 𝐭𝐨 𝐛𝐚𝐡𝐮𝐭 𝐥𝐨𝐠 𝐤𝐚𝐫𝐭𝐞 𝐡𝐚𝐢𝐧, 𝐩𝐚𝐫 𝐭𝐮𝐦𝐡𝐚𝐫𝐢 𝐣𝐚𝐢𝐬𝐢 𝐬𝐢𝐫𝐟 𝐦𝐮𝐣𝐡𝐞 𝐦𝐢𝐥𝐢 💖',
    '𝐓𝐮𝐦𝐡𝐚𝐫𝐢 𝐞𝐤 𝐦𝐮𝐬𝐤𝐚𝐧 𝐦𝐞𝐫𝐞 𝐝𝐢𝐥 𝐤𝐨 𝐬𝐮𝐤𝐨𝐨𝐧 𝐝𝐞𝐭𝐢 𝐡𝐚𝐢 🌹',
    '𝐉𝐚𝐛 𝐛𝐡𝐢 𝐭𝐮𝐦 𝐩𝐚𝐚𝐬 𝐡𝐨𝐭𝐞 𝐡𝐨, 𝐝𝐮𝐧𝐢𝐲𝐚 𝐤𝐢 𝐬𝐚𝐛𝐬𝐞 𝐤𝐡𝐮𝐬𝐡𝐧𝐚𝐬𝐞𝐞𝐛 𝐣𝐚𝐚𝐧 𝐡𝐨𝐨𝐧 💝',
    '𝐌𝐞𝐫𝐢 𝐳𝐢𝐧𝐝𝐚𝐠𝐢 𝐦𝐞𝐢𝐧 𝐭𝐮𝐦 𝐚𝐢𝐬𝐞 𝐚𝐚𝐲𝐞, 𝐣𝐚𝐢𝐬𝐞 𝐛𝐚𝐫𝐢𝐬𝐡 𝐤𝐞 𝐛𝐚𝐚𝐝 𝐝𝐡𝐨𝐨𝐩 ☀️💕'
];

function getLoveRatio() { return Math.floor(Math.random() * 41) + 60; }

async function downloadTemplate(url, filePath) {
    fs.ensureDirSync(CACHE_DIR);
    if (!fs.existsSync(filePath)) {
        const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 15000 });
        fs.writeFileSync(filePath, Buffer.from(r.data));
    }
}

async function getProfilePic(sock, jid) {
    try {
        const url = await sock.profilePictureUrl(jid, 'image');
        const r   = await axios.get(url, { responseType: 'arraybuffer', timeout: 10000 });
        return Buffer.from(r.data);
    } catch {
        const img = new Jimp({ width: 256, height: 256, color: 0x6A6A6AFF });
        return await img.getBuffer('image/jpeg');
    }
}

async function makeCircle(buffer, size) {
    const img  = await Jimp.read(buffer);
    img.resize({ w: size, h: size });
    const mask = new Jimp({ width: size, height: size, color: 0x00000000 });
    const c    = size / 2;
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++)
            if (Math.sqrt((x - c) ** 2 + (y - c) ** 2) <= c) mask.setPixelColor(0xFFFFFFFF, x, y);
    img.mask(mask, 0, 0);
    return img;
}

module.exports.config = {
    name: 'pair4',
    version: '2.0.0',
    permission: 0,
    category: 'Love',
    cooldowns: 5,
    prefix: true,
    description: 'Romantic pair edit. Usage: .pair4 or .pair4 @person'
};

module.exports.run = async function({ sock, msg }) {
    const jid       = msg.key.remoteJid;
    const senderJid = msg.key.participant || msg.key.remoteJid;
    const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

    try {
        await downloadTemplate(templateUrl, templatePath);

        const one = senderJid;
        let two   = mentioned[0] || null;

        if (!two) {
            try {
                const meta    = await sock.groupMetadata(jid);
                const members = meta.participants.map(p => p.id).filter(id => id !== senderJid);
                if (members.length) two = members[Math.floor(Math.random() * members.length)];
            } catch {}
        }

        if (!two) {
            return sock.sendMessage(jid, { text: `${BORDER}\n\n❌ No member found!\n\n${BORDER}` }, { quoted: msg });
        }

        const [a1, a2] = await Promise.all([getProfilePic(sock, one), getProfilePic(sock, two)]);
        const [c1, c2] = await Promise.all([makeCircle(a1, 160), makeCircle(a2, 160)]);

        const tpl = await Jimp.read(templatePath);
        tpl.composite(c1, 85, 160);
        tpl.composite(c2, 590, 160);

        const outPath = path.join(CACHE_DIR, `pair4_${Date.now()}.png`);
        await tpl.write(outPath);

        const n1   = one.replace('@s.whatsapp.net', '').replace('@lid', '');
        const n2   = two.replace('@s.whatsapp.net', '').replace('@lid', '');
        const rmsg = romanticMessages[Math.floor(Math.random() * romanticMessages.length)];

        await sock.sendMessage(jid, {
            image: fs.readFileSync(outPath),
            caption: `${BORDER}\n\n${rmsg}\n\n👤 @${n1}\n💕 𝑷𝑨𝑰𝑹𝑬𝑫 𝑾𝑰𝑻𝑯 💕\n👤 @${n2}\n\n❤️ Love Ratio: ${getLoveRatio()}%\n\n${BORDER}`,
            mentions: [one, two]
        }, { quoted: msg });

        try { fs.unlinkSync(outPath); } catch {}

    } catch (e) {
        console.error('[Pair4 error]', e.message);
        return sock.sendMessage(jid, { text: `${BORDER}\n\n❌ Error: ${e.message}\n\n${BORDER}` }, { quoted: msg });
    }
};
