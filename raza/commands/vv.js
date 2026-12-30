const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

module.exports.config = {
    name: 'vv',
    version: '1.0',
    permission: 0,
    category: 'utility',
    cooldowns: 5,
    prefix: true,
    description: 'Save and resend a view-once image or video permanently'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;
    const ctx = msg.message?.extendedTextMessage?.contextInfo;
    const quoted = ctx?.quotedMessage;

    if (!quoted) {
        return sock.sendMessage(jid, { text: '❌ Reply to a view-once image or video to save it!' }, { quoted: msg });
    }

    const voImage =
        quoted.viewOnceMessageV2?.message?.imageMessage ||
        quoted.viewOnceMessage?.message?.imageMessage ||
        (quoted.imageMessage?.viewOnce ? quoted.imageMessage : null);

    const voVideo =
        quoted.viewOnceMessageV2?.message?.videoMessage ||
        quoted.viewOnceMessage?.message?.videoMessage ||
        (quoted.videoMessage?.viewOnce ? quoted.videoMessage : null);

    try {
        if (voImage) {
            const stream = await downloadContentFromMessage(voImage, 'image');
            let buf = Buffer.alloc(0);
            for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
            return sock.sendMessage(jid, {
                image: buf,
                caption: `👁️ *View Once Saved!*${voImage.caption ? '\n' + voImage.caption : ''}`
            }, { quoted: msg });
        }

        if (voVideo) {
            const stream = await downloadContentFromMessage(voVideo, 'video');
            let buf = Buffer.alloc(0);
            for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
            return sock.sendMessage(jid, {
                video: buf,
                caption: `👁️ *View Once Saved!*${voVideo.caption ? '\n' + voVideo.caption : ''}`
            }, { quoted: msg });
        }

        return sock.sendMessage(jid, { text: '❌ This is not a view-once message! Reply to a view-once image/video.' }, { quoted: msg });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Error: ${err.message}` }, { quoted: msg });
    }
};
