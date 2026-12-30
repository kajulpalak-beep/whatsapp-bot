const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const axios = require('axios');
const fs    = require('fs-extra');
const path  = require('path');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');

module.exports.config = {
    name: 'remini',
    version: '1.1',
    permission: 0,
    category: 'Media',
    cooldowns: 15,
    prefix: true,
    description: 'Enhance image quality using AI. Reply to an image and use .remini'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;

    const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const imgMsg = msg.message?.imageMessage || quoted?.imageMessage;

    if (!imgMsg) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ℹ️ 𝐔𝐬𝐚𝐠𝐞: 𝐑𝐞𝐩𝐥𝐲 𝐭𝐨 𝐚𝐧 𝐢𝐦𝐚𝐠𝐞 𝐚𝐧𝐝 𝐮𝐬𝐞: .𝐫𝐞𝐦𝐢𝐧𝐢  █\n${BOX}`
        }, { quoted: msg });
    }

    await sock.sendMessage(jid, {
        text: `${BORDER}\n\n${BOX}\n█  ✨ 𝐄𝐧𝐡𝐚𝐧𝐜𝐢𝐧𝐠 𝐢𝐦𝐚𝐠𝐞... (𝐔𝐩 𝐭𝐨 𝟑 𝐦𝐢𝐧𝐬)  █\n${BOX}`
    }, { quoted: msg });

    fs.ensureDirSync(CACHE_DIR);
    const inPath  = path.join(CACHE_DIR, `remini_in_${Date.now()}.jpg`);
    const outPath = path.join(CACHE_DIR, `remini_out_${Date.now()}.jpg`);

    try {
        const stream = await downloadContentFromMessage(imgMsg, 'image');
        let buf = Buffer.alloc(0);
        for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
        fs.writeFileSync(inPath, buf);

        const imgbbKey = 'e17a15dd6af452cbe53747c0b2b0866d';
        const base64   = buf.toString('base64');
        const form     = new URLSearchParams();
        form.append('key', imgbbKey);
        form.append('image', base64);
        const uploadRes = await axios.post('https://api.imgbb.com/1/upload', form, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 30000
        });
        const imageUrl = uploadRes.data?.data?.url;
        if (!imageUrl) throw new Error('ImgBB upload failed');

        try { fs.unlinkSync(inPath); } catch {}

        const apiRes = await axios.get(
            `https://anabot.my.id/api/ai/remini?imageUrl=${encodeURIComponent(imageUrl)}&apikey=freeApikey`,
            { timeout: 180000, headers: { accept: 'application/json' } }
        );

        const resultUrl = apiRes.data?.data?.result || apiRes.data?.result;
        if (!resultUrl) throw new Error('No result URL from API');

        const dl = await axios.get(resultUrl, {
            responseType: 'arraybuffer',
            timeout: 30000,
            headers: { 'User-Agent': 'Mozilla/5.0' }
        });
        fs.writeFileSync(outPath, Buffer.from(dl.data));

        await sock.sendMessage(jid, {
            image: fs.readFileSync(outPath),
            caption: `${BORDER}\n\n${BOX}\n█  ✨ 𝐈𝐦𝐚𝐠𝐞 𝐄𝐧𝐡𝐚𝐧𝐜𝐞𝐝!  █\n${BOX}`
        }, { quoted: msg });

        try { fs.unlinkSync(outPath); } catch {}

    } catch (e) {
        console.log('[Remini error]', e.message);
        try { if (fs.existsSync(inPath)) fs.unlinkSync(inPath); } catch {}
        try { if (fs.existsSync(outPath)) fs.unlinkSync(outPath); } catch {}
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐄𝐧𝐡𝐚𝐧𝐜𝐞 𝐟𝐚𝐢𝐥𝐞𝐝: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
