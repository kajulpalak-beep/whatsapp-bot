module.exports.config = {
    name: 'admininfo',
    aliases: ['admins', 'adminlist'],
    version: '1.0',
    permission: 0,
    category: 'info',
    cooldowns: 5,
    prefix: true,
    description: 'Show bot admins and group admins info'
};

module.exports.run = async function({ sock, msg, botid, admin }) {
    const { jidNorm, isGroup } = require('../../utility/utils.js');
    const jid = msg.key.remoteJid;

    // ── Bot admins list ─────────────────────────────────────────────────────
    const botAdminLines = admin.length
        ? admin.map((a, i) => `  ${i + 1}. @${jidNorm(a)}`).join('\n')
        : '  _No bot admins_';

    // ── Group admins (only if in a group) ──────────────────────────────────
    let groupAdminSection = '';
    if (isGroup(jid)) {
        try {
            const meta        = await sock.groupMetadata(jid);
            const groupAdmins = meta.participants.filter(p =>
                p.admin === 'admin' || p.admin === 'superadmin'
            );
            const groupAdminLines = groupAdmins.length
                ? groupAdmins.map((p, i) =>
                    `  ${i + 1}. @${jidNorm(p.id)}${p.admin === 'superadmin' ? ' 👑' : ''}`
                  ).join('\n')
                : '  _No group admins_';

            groupAdminSection =
                `\n\n👑 *Group Admins [${groupAdmins.length}]:*\n${groupAdminLines}`;
        } catch {
            groupAdminSection = '\n\n👑 *Group Admins:* _Could not fetch info_';
        }
    }

    const text =
        `🤖 *Admin Information*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n\n` +
        `🛡️ *Bot Admins [${admin.length}]:*\n` +
        `${botAdminLines}` +
        groupAdminSection +
        `\n\n━━━━━━━━━━━━━━━━━━━━\n` +
        `🆔 *Bot ID:* ${botid}`;

    return sock.sendMessage(jid, {
        text,
        mentions: admin
    }, { quoted: msg });
};
