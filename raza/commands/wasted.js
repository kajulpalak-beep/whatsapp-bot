const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const axios    = require('axios');
const fs       = require('fs-extra');
const path     = require('path');
const FormData = require('form-data');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');

async function applyWasted(imgBuffer) {
    const form = new FormData();
    form.append('image', imgBuffer, { filename: 'image.jpg', contentType: 'image/jpeg' });
    form.append('bannerTopPercent', '50');
    form.append('bannerWidthPercent', '80');
    form.append('isPublic', 'true');
    const response = await axios.post('https://wastedgenerator.com/generate', form, {
        headers: {
            ...form.getHeaders(),
            origin: 'https://wastedgenerator.com',
            referer: 'https://wastedgenerator.com/',
            'user-agent': 'Mozilla/5.0'
        },
        timeout: 60000
    });
    if (!response.data?.success) throw new Error('Wasted API failed');
    return 'https://wastedgenerator.com' + response.data.filePath;
}

module.exports.config = {
    name: 'wasted',
    version: '1.0.0',
    permission: 0,
    category: 'Fun',
    cooldowns: 10,
    prefix: true,
    description: 'Apply GTA-style WASTED filter. Reply to an image and use .wasted'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;

    const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const imgMsg = msg.message?.imageMessage || quoted?.imageMessage;

    if (!imgMsg) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐊𝐢𝐬𝐢 𝐢𝐦𝐚𝐠𝐞 𝐤𝐨 𝐫𝐞𝐩𝐥𝐲 𝐤𝐚𝐫𝐤𝐞 𝐥𝐢𝐤𝐡𝐨: .wasted  █\n${BOX}`
        }, { quoted: msg });
    }

    await sock.sendMessage(jid, {
        text: `${BORDER}\n\n${BOX}\n█  🎬 𝐖𝐀𝐒𝐓𝐄𝐃 𝐞𝐟𝐟𝐞𝐜𝐭 𝐥𝐚𝐠 𝐫𝐚𝐡𝐚 𝐡𝐚𝐢...  █\n${BOX}`
    }, { quoted: msg });

    fs.ensureDirSync(CACHE_DIR);
    const imagePath = path.join(CACHE_DIR, `wasted_${Date.now()}.png`);

    try {
        const stream = await downloadContentFromMessage(imgMsg, 'image');
        let buf = Buffer.alloc(0);
        for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);

        const resultUrl = await applyWasted(buf);
        const resultImg = await axios.get(resultUrl, { responseType: 'arraybuffer', timeout: 30000 });
        fs.writeFileSync(imagePath, Buffer.from(resultImg.data));

        await sock.sendMessage(jid, {
            image: fs.readFileSync(imagePath),
            caption: `${BORDER}\n\n${BOX}\n█  💀 𝐖𝐀𝐒𝐓𝐄𝐃!  █\n${BOX}`
        }, { quoted: msg });

        try { fs.unlinkSync(imagePath); } catch {}

    } catch (e) {
        console.error('[Wasted error]', e.message);
        try { if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath); } catch {}
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐄𝐫𝐫𝐨𝐫: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
