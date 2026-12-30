const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const axios = require('axios');
const fs    = require('fs-extra');
const path  = require('path');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');

module.exports.config = {
    name: 'ibb',
    version: '1.0.1',
    permission: 0,
    category: 'Utility',
    cooldowns: 5,
    prefix: true,
    description: 'Upload image to ImgBB and get permanent link. Reply to an image and use .ibb'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;

    const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const imgMsg = msg.message?.imageMessage || quoted?.imageMessage;

    if (!imgMsg) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐊𝐢𝐬𝐢 𝐢𝐦𝐚𝐠𝐞 𝐤𝐨 𝐫𝐞𝐩𝐥𝐲 𝐤𝐚𝐫𝐤𝐞 𝐥𝐢𝐤𝐡𝐨: .ibb  █\n${BOX}`
        }, { quoted: msg });
    }

    await sock.sendMessage(jid, {
        text: `${BORDER}\n\n${BOX}\n█  ⏳ 𝐈𝐦𝐚𝐠𝐞 𝐮𝐩𝐥𝐨𝐚𝐝 𝐡𝐨 𝐫𝐚𝐡𝐢 𝐡𝐚𝐢...  █\n${BOX}`
    }, { quoted: msg });

    try {
        const stream = await downloadContentFromMessage(imgMsg, 'image');
        let buf = Buffer.alloc(0);
        for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);

        const base64 = buf.toString('base64');
        const form   = new URLSearchParams();
        form.append('key', 'e17a15dd6af452cbe53747c0b2b0866d');
        form.append('image', base64);

        const uploadRes = await axios.post('https://api.imgbb.com/1/upload', form, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            timeout: 30000
        });

        const url     = uploadRes.data?.data?.url;
        const delUrl  = uploadRes.data?.data?.delete_url;
        const viewUrl = uploadRes.data?.data?.display_url;

        if (!url) throw new Error('Upload failed - no URL returned');

        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ⚡ 𝐈𝐦𝐚𝐠𝐞 𝐔𝐩𝐥𝐨𝐚𝐝𝐞𝐝!  █\n${BOX}\n█  🔗 URL: ${url}\n█  🖼️ Display: ${viewUrl || url}\n${BOX}`
        }, { quoted: msg });

    } catch (e) {
        console.log('[IBB error]', e.message);
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐔𝐩𝐥𝐨𝐚𝐝 𝐟𝐚𝐢𝐥𝐞𝐝: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
