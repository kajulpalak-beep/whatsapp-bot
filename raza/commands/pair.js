const { Jimp } = require('jimp');
const axios    = require('axios');
const fs       = require('fs-extra');
const path     = require('path');

const BORDER   = '❂━━❂━━❂━━❂━━❂';
const CACHE_DIR = path.join(process.cwd(), 'cache', 'canvas');

const templateUrl  = 'https://i.ibb.co/nMcPznDm/d57df01d663b.jpg';
const templatePath = path.join(CACHE_DIR, 'pair_new_template.png');

const romanticMessages = [
    '𝒀𝒐𝒖 𝒂𝒓𝒆 𝒕𝒉𝒆 𝒓𝒆𝒂𝒔𝒐𝒏 𝑰 𝒔𝒎𝒊𝒍𝒆 💖',
    '𝑰𝒏 𝒚𝒐𝒖𝒓 𝒆𝒚𝒆𝒔, 𝑰 𝒇𝒐𝒖𝒏𝒅 𝒉𝒐𝒎𝒆 🏡✨',
    '𝑬𝒗𝒆𝒓𝒚 𝒍𝒐𝒗𝒆 𝒔𝒕𝒐𝒓𝒚 𝒊𝒔 𝒃𝒆𝒂𝒖𝒕𝒊𝒇𝒖𝒍, 𝒃𝒖𝒕 𝒐𝒖𝒓𝒔 𝒊𝒔 𝒎𝒚 𝒇𝒂𝒗𝒐𝒓𝒊𝒕𝒆 💕',
    '𝒀𝒐𝒖 𝒂𝒓𝒆 𝒎𝒚 𝒕𝒐𝒅𝒂𝒚 𝒂𝒏𝒅 𝒂𝒍𝒍 𝒐𝒇 𝒎𝒚 𝒕𝒐𝒎𝒐𝒓𝒓𝒐𝒘𝒔 💝',
    '𝑾𝒊𝒕𝒉 𝒚𝒐𝒖, 𝑰 𝒂𝒎 𝒉𝒐𝒎𝒆 🌹',
    '𝑳𝒐𝒗𝒆 𝒊𝒔 𝒏𝒐𝒕 𝒋𝒖𝒔𝒕 𝒂 𝒇𝒆𝒆𝒍𝒊𝒏𝒈, 𝒊𝒕\'𝒔 𝒚𝒐𝒖 💓',
    '𝑻𝒐𝒈𝒆𝒕𝒉𝒆𝒓 𝒊𝒔 𝒎𝒚 𝒇𝒂𝒗𝒐𝒓𝒊𝒕𝒆 𝒑𝒍𝒂𝒄𝒆 𝒕𝒐 𝒃𝒆 💞',
    '𝒀𝒐𝒖 𝒎𝒂𝒌𝒆 𝒎𝒚 𝒉𝒆𝒂𝒓𝒕 𝒔𝒎𝒊𝒍𝒆 ❤️',
    '𝑰𝒏 𝒂 𝒔𝒆𝒂 𝒐𝒇 𝒑𝒆𝒐𝒑𝒍𝒆, 𝒎𝒚 𝒆𝒚𝒆𝒔 𝒘𝒊𝒍𝒍 𝒂𝒍𝒘𝒂𝒚𝒔 𝒔𝒆𝒂𝒓𝒄𝒉 𝒇𝒐𝒓 𝒚𝒐𝒖 👀💕',
    '𝒀𝒐𝒖 𝒂𝒏𝒅 𝒎𝒆, 𝒇𝒐𝒓𝒆𝒗𝒆𝒓 𝒂𝒏𝒅 𝒂𝒍𝒘𝒂𝒚𝒔 🌟'
];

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
    name: 'pair',
    version: '2.0.0',
    permission: 0,
    category: 'Love',
    cooldowns: 5,
    prefix: true,
    description: 'Create a romantic pair edit. Usage: .pair or .pair @person'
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
            return sock.sendMessage(jid, {
                text: `${BORDER}\n\n❌ No member found! @mention someone.\n\n${BORDER}`
            }, { quoted: msg });
        }

        const [a1, a2] = await Promise.all([getProfilePic(sock, one), getProfilePic(sock, two)]);
        const [c1, c2] = await Promise.all([makeCircle(a1, 280), makeCircle(a2, 280)]);

        const tpl = await Jimp.read(templatePath);
        tpl.composite(c1, 63, 80);
        tpl.composite(c2, 525, 88);

        const outPath = path.join(CACHE_DIR, `pair_${Date.now()}.png`);
        await tpl.write(outPath);

        const n1  = one.replace('@s.whatsapp.net', '').replace('@lid', '');
        const n2  = two.replace('@s.whatsapp.net', '').replace('@lid', '');
        const msg2 = romanticMessages[Math.floor(Math.random() * romanticMessages.length)];

        await sock.sendMessage(jid, {
            image: fs.readFileSync(outPath),
            caption: `${BORDER}\n\n${msg2}\n\n👤 @${n1}\n💕 𝑷𝑨𝑰𝑹𝑬𝑫 𝑾𝑰𝑻𝑯 💕\n👤 @${n2}\n\n${BORDER}`,
            mentions: [one, two]
        }, { quoted: msg });

        try { fs.unlinkSync(outPath); } catch {}

    } catch (e) {
        console.error('[Pair error]', e.message);
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n❌ Pair banane mein error: ${e.message}\n\n${BORDER}`
        }, { quoted: msg });
    }
};
