module.exports.config = {
    name: 'removeadmin',
    aliases: ['adminremove', 'rmadmin', 'deladmin'],
    version: '1.0',
    permission: 2,
    category: 'admin',
    cooldowns: 3,
    prefix: true,
    description: 'Remove a bot admin'
};

module.exports.run = async function({ sock, msg, args, botid, admin }) {
    const fs   = require('fs-extra');
    const path = require('path');
    const { jidNorm } = require('../../utility/utils.js');
    const jid  = msg.key.remoteJid;

    let phone = args[0]?.replace(/[^0-9]/g, '');

    const mentions = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if (!phone && mentions.length) phone = jidNorm(mentions[0]);

    if (!phone) {
        const ctx = msg.message?.extendedTextMessage?.contextInfo;
        if (ctx?.participant) phone = jidNorm(ctx.participant);
    }

    if (!phone) {
        return sock.sendMessage(jid, {
            text: `❓ *Usage:*\n• *.removeadmin 923001234567*\n• *.removeadmin @mention*\n• Reply to a message and use *.removeadmin*\n\n📋 *Current Admins:*\n` +
                  admin.map((a, i) => `${i + 1}. @${jidNorm(a)}`).join('\n'),
            mentions: admin
        }, { quoted: msg });
    }

    const targetJid = `${phone}@s.whatsapp.net`;
    const exists = admin.some(a => jidNorm(a) === phone);

    if (!exists) {
        return sock.sendMessage(jid, {
            text: `⚠️ *@${phone}* is not in the admin list.`,
            mentions: [targetJid]
        }, { quoted: msg });
    }

    try {
        const botsPath = path.join(process.cwd(), 'bots.json');
        const bots     = JSON.parse(fs.readFileSync(botsPath, 'utf-8'));
        const idx      = bots.findIndex(b => b.uid === botid);
        if (idx === -1) return sock.sendMessage(jid, { text: '❌ Bot data not found.' }, { quoted: msg });

        bots[idx].admins = (bots[idx].admins || []).filter(a => jidNorm(a) !== phone);
        fs.writeFileSync(botsPath, JSON.stringify(bots, null, 2));
        delete require.cache[require.resolve(botsPath)];

        return sock.sendMessage(jid, {
            text: `✅ *@${phone}* has been removed from the admin list.`,
            mentions: [targetJid]
        }, { quoted: msg });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Error: ${err.message}` }, { quoted: msg });
    }
};
