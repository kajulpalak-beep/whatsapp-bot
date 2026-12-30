const { Jimp } = require('jimp');
const axios    = require('axios');
const fs       = require('fs-extra');
const path     = require('path');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache', 'canvas');

const templateUrl  = 'https://i.postimg.cc/4xBkjr2h/1d7bf01f9f774e687566259fd7fef721.jpg';
const templatePath = path.join(CACHE_DIR, 'watch_template.png');

const romanticPoetry = [
    '𝒀𝒐𝒖 & 𝑰 𝒂𝒓𝒆 𝒕𝒘𝒐 𝒔𝒐𝒖𝒍𝒔 𝒘𝒓𝒊𝒕𝒕𝒆𝒏 𝒊𝒏 𝒕𝒉𝒆 𝒔𝒂𝒎𝒆 𝒍𝒐𝒗𝒆 𝒔𝒕𝒐𝒓𝒚 💖',
    '𝑬𝒗𝒆𝒓𝒚 𝒈𝒍𝒂𝒏𝒄𝒆 𝒐𝒇 𝒚𝒐𝒖𝒓𝒔 𝒔𝒕𝒆𝒂𝒍𝒔 𝒂 𝒑𝒊𝒆𝒄𝒆 𝒐𝒇 𝒎𝒚 𝒉𝒆𝒂𝒓𝒕 💕',
    '𝑰𝒏 𝒚𝒐𝒖𝒓 𝒆𝒚𝒆𝒔, 𝑰 𝒇𝒐𝒖𝒏𝒅 𝒕𝒉𝒆 𝒉𝒐𝒎𝒆 𝑰 𝒘𝒂𝒔 𝒔𝒆𝒂𝒓𝒄𝒉𝒊𝒏𝒈 𝒇𝒐𝒓 🌹',
    '𝑾𝒊𝒕𝒉 𝒚𝒐𝒖, 𝒆𝒗𝒆𝒓𝒚 𝒔𝒆𝒄𝒐𝒏𝒅 𝒇𝒆𝒆𝒍𝒔 𝒍𝒊𝒌𝒆 𝒑𝒐𝒆𝒕𝒓𝒚 🥀',
    '𝑻𝒘𝒐 𝒉𝒆𝒂𝒓𝒕𝒔, 𝒐𝒏𝒆 𝒓𝒉𝒚𝒕𝒉𝒎, 𝒊𝒏𝒇𝒊𝒏𝒊𝒕𝒆 𝒎𝒆𝒎𝒐𝒓𝒊𝒆𝒔 💞',
    '𝑳𝒐𝒗𝒆 𝒊𝒔 𝒏𝒐𝒕 𝒂𝒃𝒐𝒖𝒕 𝒕𝒊𝒎𝒆, 𝒊𝒕\'𝒔 𝒂𝒃𝒐𝒖𝒕 𝒕𝒉𝒆 𝒎𝒐𝒎𝒆𝒏𝒕𝒔 𝒘𝒆 𝒄𝒓𝒆𝒂𝒕𝒆 ✨'
];

async function downloadTemplate() {
    fs.ensureDirSync(CACHE_DIR);
    if (!fs.existsSync(templatePath)) {
        const res = await axios.get(templateUrl, { responseType: 'arraybuffer', timeout: 15000 });
        fs.writeFileSync(templatePath, Buffer.from(res.data));
    }
}

async function getProfilePic(sock, jid) {
    try {
        const ppUrl = await sock.profilePictureUrl(jid, 'image');
        const res   = await axios.get(ppUrl, { responseType: 'arraybuffer', timeout: 10000 });
        return Buffer.from(res.data);
    } catch {
        // Generate a default grey avatar using Jimp — no external URL needed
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
    name: 'watch',
    version: '1.1.0',
    permission: 0,
    category: 'Love',
    cooldowns: 5,
    prefix: true,
    description: 'Create a romantic watch pair edit. Use .watch or .watch @person'
};

module.exports.run = async function({ sock, msg }) {
    const jid       = msg.key.remoteJid;
    const senderJid = msg.key.participant || msg.key.remoteJid;
    const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

    try {
        await downloadTemplate();

        const one = senderJid;
        let two   = mentioned[0] || null;

        if (!two) {
            try {
                const meta    = await sock.groupMetadata(jid);
                const members = (meta.participants || []).map(p => p.id).filter(id => id !== senderJid);
                if (members.length) two = members[Math.floor(Math.random() * members.length)];
            } catch {}
        }

        if (!two) {
            return sock.sendMessage(jid, {
                text: `${BORDER}\n\n${BOX}\n█  ❌ No member found! @mention someone.  █\n${BOX}`
            }, { quoted: msg });
        }

        const [a1, a2] = await Promise.all([getProfilePic(sock, one), getProfilePic(sock, two)]);
        const [c1, c2] = await Promise.all([makeCircle(a1, 114), makeCircle(a2, 118)]);

        const tpl = await Jimp.read(templatePath);
        tpl.composite(c1, 45, 367);
        tpl.composite(c2, 386, 433);

        const outPath = path.join(CACHE_DIR, `watch_${Date.now()}.png`);
        await tpl.write(outPath);

        const n1      = one.replace('@s.whatsapp.net', '').replace('@lid', '');
        const n2      = two.replace('@s.whatsapp.net', '').replace('@lid', '');
        const poetry  = romanticPoetry[Math.floor(Math.random() * romanticPoetry.length)];

        await sock.sendMessage(jid, {
            image: fs.readFileSync(outPath),
            caption: `${BORDER}\n\n${BOX}\n█  ⌚ 𝐖𝐀𝐓𝐂𝐇 𝐏𝐀𝐈𝐑 ⌚  █\n${BOX}\n█  ${poetry}  █\n${BOX}\n█  👤 @${n1}  █\n█  💕 𝐏𝐚𝐢𝐫𝐞𝐝 𝐖𝐢𝐭𝐡 💕  █\n█  👤 @${n2}  █\n${BOX}`,
            mentions: [one, two]
        }, { quoted: msg });

        try { fs.unlinkSync(outPath); } catch {}

    } catch (e) {
        console.error('[Watch error]', e.message);
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐖𝐚𝐭𝐜𝐡 𝐩𝐚𝐢𝐫 𝐞𝐫𝐫𝐨𝐫: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
