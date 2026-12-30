module.exports.config = {
    name: 'warnings',
    aliases: ['warnlist', 'warncount'],
    version: '1.0',
    permission: 1,
    category: 'group',
    cooldowns: 3,
    prefix: true,
    description: 'Check or reset a user\'s warnings'
};

module.exports.run = async function({ sock, msg, args, prefix }) {
    const { getWarnings, clearWarnings } = require('../../system/groupSettings.js');
    const { jidNorm } = require('../../utility/utils.js');
    const jid = msg.key.remoteJid;

    if (!jid.endsWith('@g.us')) {
        return sock.sendMessage(jid, { text: '❌ Groups only!' }, { quoted: msg });
    }

    const sub  = (args[0] || '').toLowerCase();
    const ctx  = msg.message?.extendedTextMessage?.contextInfo;
    const ment = ctx?.mentionedJid || [];
    const target = ment[0] || ctx?.participant || null;

    if (sub === 'reset' || sub === 'clear') {
        if (!target) {
            return sock.sendMessage(jid, {
                text: `❓ Usage: \`${prefix}warnings reset @user\``
            }, { quoted: msg });
        }
        clearWarnings(jid, target);
        return sock.sendMessage(jid, {
            text: `✅ @${jidNorm(target)} warnings have been reset.`,
            mentions: [target]
        }, { quoted: msg });
    }

    if (target) {
        const count = getWarnings(jid, target);
        return sock.sendMessage(jid, {
            text: `📋 *Warnings*\n\n👤 @${jidNorm(target)}\n⚠️ Count: ${count}/3`,
            mentions: [target]
        }, { quoted: msg });
    }

    return sock.sendMessage(jid, {
        text: `❓ *Usage:*\n• \`${prefix}warnings @user\` — Check warnings\n• \`${prefix}warnings reset @user\` — Reset warnings`
    }, { quoted: msg });
};
