module.exports.config = {
    name: 'antilink',
    aliases: ['al'],
    version: '1.0',
    permission: 1,
    category: 'group',
    cooldowns: 3,
    prefix: true,
    description: 'Prevent links from being sent in the group'
};

module.exports.run = async function({ sock, msg, args, prefix }) {
    const { setAntilink, getAntilink } = require('../../system/groupSettings.js');
    const jid = msg.key.remoteJid;

    if (!jid.endsWith('@g.us')) {
        return sock.sendMessage(jid, { text: '❌ Groups only!' }, { quoted: msg });
    }

    const sub    = (args[0] || '').toLowerCase();
    const action = (args[1] || 'delete').toLowerCase();

    if (!sub) {
        const current = getAntilink(jid);
        return sock.sendMessage(jid, {
            text: `🔗 *AntiLink Settings*\n\n` +
                  `Status: *${current?.enabled ? '✅ ON' : '❌ OFF'}*\n` +
                  `Action: *${current?.action || 'delete'}*\n\n` +
                  `*Usage:*\n` +
                  `• \`${prefix}antilink on\` — Enable (default: delete)\n` +
                  `• \`${prefix}antilink on kick\` — Kick on link send\n` +
                  `• \`${prefix}antilink on warn\` — Kick after 3 warnings\n` +
                  `• \`${prefix}antilink off\` — Disable`
        }, { quoted: msg });
    }

    if (sub === 'off') {
        setAntilink(jid, false, 'delete');
        return sock.sendMessage(jid, { text: '❌ *AntiLink* has been disabled.' }, { quoted: msg });
    }

    if (sub === 'on') {
        const validActions = ['delete', 'kick', 'warn'];
        const chosenAction = validActions.includes(action) ? action : 'delete';
        setAntilink(jid, true, chosenAction);
        const desc = {
            delete: 'Link will be deleted and a warning issued',
            kick:   'Sender will be removed from the group',
            warn:   'Sender will be kicked after 3 warnings'
        };
        return sock.sendMessage(jid, {
            text: `✅ *AntiLink ON*\n\n` +
                  `⚡ Action: *${chosenAction.toUpperCase()}*\n` +
                  `📝 ${desc[chosenAction]}\n\n` +
                  `_Admins and bot owner are exempt_`
        }, { quoted: msg });
    }

    return sock.sendMessage(jid, {
        text: `❓ Usage: \`${prefix}antilink on/off [delete|kick|warn]\``
    }, { quoted: msg });
};

// ── Antilink detection (called from listen.js on every message) ──────────────
module.exports.detect = async function({ sock, msg, botAdmins, botID }) {
    try {
        const { getAntilink, incrementWarning, resetWarning } = require('../../system/groupSettings.js');
        const resolvePhone = require('../../system/resolvePhone.js');
        const { jidNorm } = require('../../utility/utils.js');

        const jid = msg.key.remoteJid;
        if (!jid || !jid.endsWith('@g.us')) return;
        if (!msg.message) return;

        const config = getAntilink(jid);
        if (!config?.enabled) return;

        const sender = msg.key.participant || msg.key.remoteJid;
        if (!sender) return;

        // Resolve sender phone (handles LID format too)
        const senderPhone = await resolvePhone(sock, jid, sender);

        // Admins bypass antilink
        const adminPhones = (botAdmins || []).map(a => jidNorm(a));
        if (senderPhone === botID || adminPhones.includes(senderPhone)) return;

        // Check if sender is group admin — group admins bypass too
        try {
            const meta  = await sock.groupMetadata(jid);
            const found = meta.participants.find(p => {
                const pPhone = (p.id || '').split('@')[0].split(':')[0];
                const pLidNum = (p.lid || '').split('@')[0].split(':')[0];
                return (pPhone === senderPhone || pLidNum === senderPhone) &&
                       (p.admin === 'admin' || p.admin === 'superadmin');
            });
            if (found) return;
        } catch {}

        // Get message text
        const text = (
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            msg.message?.imageMessage?.caption ||
            msg.message?.videoMessage?.caption || ''
        );
        if (!text) return;

        // Link detection regex
        const linkRegex = /(?:https?:\/\/)?(?:www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z]{2,6}\b(?:[-a-zA-Z0-9@:%_+.~#?&/=]*)/i;
        if (!linkRegex.test(text)) return;

        const action = config.action || 'delete';

        // Delete the message first (use original _origSend to bypass image wrapper)
        try {
            await sock.sendMessage(jid, { delete: msg.key });
        } catch {}

        if (action === 'delete') {
            await sock.sendMessage(jid, {
                text: `🚫 *AntiLink Alert!*\n\n@${senderPhone} sending links is not allowed!`,
                mentions: [sender]
            });
        } else if (action === 'kick') {
            try { await sock.groupParticipantsUpdate(jid, [sender], 'remove'); } catch {}
            await sock.sendMessage(jid, {
                text: `🚫 @${senderPhone} has been removed for sending a link!`,
                mentions: [sender]
            });
        } else if (action === 'warn') {
            const count = incrementWarning(jid, sender);
            if (count >= 3) {
                try { await sock.groupParticipantsUpdate(jid, [sender], 'remove'); } catch {}
                resetWarning(jid, sender);
                await sock.sendMessage(jid, {
                    text: `🚫 @${senderPhone} has been kicked after 3 warnings! ❌`,
                    mentions: [sender]
                });
            } else {
                await sock.sendMessage(jid, {
                    text: `⚠️ *Warning ${count}/3* — @${senderPhone} stop sending links!\nYou will be kicked after 3 warnings.`,
                    mentions: [sender]
                });
            }
        }
    } catch {}
};
