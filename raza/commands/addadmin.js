module.exports.config = {
    name: 'addadmin',
    aliases: ['adminadd'],
    version: '1.0',
    permission: 2,
    category: 'admin',
    cooldowns: 3,
    prefix: true,
    description: 'Add a bot admin by phone number or mention'
};

module.exports.run = async function({ sock, msg, args, botid, admin }) {
    const fs   = require('fs-extra');
    const path = require('path');
    const { jidNorm } = require('../../utility/utils.js');
    const jid  = msg.key.remoteJid;

    // Get number from args, mention, or reply
    let phone = args[0]?.replace(/[^0-9]/g, '');

    // Check mentions
    const mentions = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (!phone && mentions.length) phone = jidNorm(mentions[0]);

    // Check quoted message
    if (!phone) {
        const ctx = msg.message?.extendedTextMessage?.contextInfo;
        if (ctx?.participant) phone = jidNorm(ctx.participant);
    }

    if (!phone) {
        return sock.sendMessage(jid, {
            text: `❓ *Usage:*\n• *.addadmin 923001234567*\n• *.addadmin @mention*\n• Reply to a message and use *.addadmin*`
        }, { quoted: msg });
    }

    const newJid = `${phone}@s.whatsapp.net`;

    // Don't add duplicates
    if (admin.some(a => jidNorm(a) === phone)) {
        return sock.sendMessage(jid, {
            text: `⚠️ *@${phone}* is already a bot admin!`,
            mentions: [newJid]
        }, { quoted: msg });
    }

    try {
        const botsPath = path.join(process.cwd(), 'bots.json');
        const bots     = JSON.parse(fs.readFileSync(botsPath, 'utf-8'));
        const idx      = bots.findIndex(b => b.uid === botid);
        if (idx === -1) return sock.sendMessage(jid, { text: '❌ Bot data not found.' }, { quoted: msg });

        if (!bots[idx].admins) bots[idx].admins = [];
        bots[idx].admins.push(newJid);
        fs.writeFileSync(botsPath, JSON.stringify(bots, null, 2));
        delete require.cache[require.resolve(botsPath)];

        return sock.sendMessage(jid, {
            text: `✅ *@${phone}* has been added as a bot admin!\n\nThey can now use all admin commands.`,
            mentions: [newJid]
        }, { quoted: msg });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Error: ${err.message}` }, { quoted: msg });
    }
};
