module.exports.config = {
    name: 'warn',
    aliases: ['warning'],
    version: '1.0',
    permission: 1,
    category: 'group',
    cooldowns: 3,
    prefix: true,
    description: 'Warn a user (auto-kick after 3 warnings)'
};

module.exports.run = async function({ sock, msg, args, prefix }) {
    const { incrementWarning, resetWarning, getWarnings } = require('../../system/groupSettings.js');
    const { jidNorm } = require('../../utility/utils.js');
    const jid = msg.key.remoteJid;

    if (!jid.endsWith('@g.us')) {
        return sock.sendMessage(jid, { text: '❌ Groups only!' }, { quoted: msg });
    }

    const ctx      = msg.message?.extendedTextMessage?.contextInfo;
    const mentions = ctx?.mentionedJid || [];
    const target   = mentions[0] || (ctx?.participant ? ctx.participant : null);

    if (!target) {
        return sock.sendMessage(jid, {
            text: `❓ *Usage:*\n• \`${prefix}warn @user\`\n• Reply to a message and use \`${prefix}warn\``
        }, { quoted: msg });
    }

    const count = incrementWarning(jid, target);
    const phone = jidNorm(target);

    if (count >= 3) {
        try { await sock.groupParticipantsUpdate(jid, [target], 'remove'); } catch {}
        resetWarning(jid, target);
        return sock.sendMessage(jid, {
            text: `🚫 *AUTO-KICK*\n\n@${phone} has been removed after 3 warnings!`,
            mentions: [target]
        }, { quoted: msg });
    }

    return sock.sendMessage(jid, {
        text: `⚠️ *WARNING ${count}/3*\n\n` +
              `👤 User: @${phone}\n` +
              `⚠️ Warnings: ${count}/3\n\n` +
              `_${3 - count} more warning(s) until kick!_`,
        mentions: [target]
    }, { quoted: msg });
};
