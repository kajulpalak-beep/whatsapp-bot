const { Jimp } = require('jimp');
const axios    = require('axios');
const fs       = require('fs-extra');
const path     = require('path');

const BORDER    = '❂━━❂━━❂━━❂━━❂';
const CACHE_DIR = path.join(process.cwd(), 'cache', 'canvas');

const templateUrl  = 'https://i.ibb.co/mVMcf30B/c6b869aae271.jpg';
const templatePath = path.join(CACHE_DIR, 'pair6_template.png');

const romanticMessages = [
    '𝐓𝐮𝐦 𝐦𝐞𝐫𝐢 𝐫𝐨𝐨𝐡 𝐦𝐞𝐢𝐧 𝐛𝐚𝐬𝐞 𝐡𝐨 💕',
    '𝐏𝐲𝐚𝐚𝐫 𝐤𝐢 𝐝𝐮𝐧𝐢𝐲𝐚 𝐦𝐞𝐢𝐧 𝐬𝐢𝐫𝐟 𝐭𝐮𝐦 𝐡𝐨 💖',
    '𝐓𝐮𝐦𝐡𝐚𝐫𝐞 𝐛𝐢𝐧𝐚 𝐣𝐞𝐞𝐧𝐚 𝐧𝐚𝐦𝐮𝐦𝐤𝐢𝐧 𝐡𝐚𝐢 🌹',
    '𝐌𝐞𝐫𝐢 𝐡𝐚𝐫 𝐬𝐮𝐛𝐚𝐡 𝐭𝐮𝐦𝐡𝐚𝐫𝐞 𝐧𝐚𝐚𝐦 𝐬𝐞 ☀️💕'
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
    name: 'pair6',
    version: '2.0.0',
    permission: 0,
    category: 'Love',
    cooldowns: 5,
    prefix: true,
    description: 'Romantic pair edit. Usage: .pair6 or .pair6 @person'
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
        const [c1, c2] = await Promise.all([makeCircle(a1, 140), makeCircle(a2, 140)]);

        const tpl = await Jimp.read(templatePath);
        tpl.composite(c1, 23, 140);
        tpl.composite(c2, 310, 138);

        const outPath = path.join(CACHE_DIR, `pair6_${Date.now()}.png`);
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
        console.error('[Pair6 error]', e.message);
        return sock.sendMessage(jid, { text: `${BORDER}\n\n❌ Error: ${e.message}\n\n${BORDER}` }, { quoted: msg });
    }
};
