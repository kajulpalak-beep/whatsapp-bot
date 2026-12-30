module.exports.config = {
    name: 'groupinfo',
    aliases: ['ginfo', 'gi'],
    version: '1.0',
    permission: 0,
    category: 'group',
    cooldowns: 5,
    prefix: true,
    description: 'Show group information'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) {
        return sock.sendMessage(jid, { text: '❌ Ye command sirf groups mein kaam karta hai!' }, { quoted: msg });
    }

    try {
        const meta    = await sock.groupMetadata(jid);
        const total   = meta.participants.length;
        const admins  = meta.participants.filter(p => p.admin).length;
        const created = meta.creation ? new Date(meta.creation * 1000).toLocaleDateString('en-PK') : 'Unknown';
        const desc    = meta.desc ? meta.desc.toString() : 'No description';

        return sock.sendMessage(jid, {
            text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  👥 𝐆𝐫𝐨𝐮𝐩 𝐈𝐧𝐟𝐨  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  📌 𝐍𝐚𝐦𝐞: ${meta.subject}
█  🆔 𝐈𝐃: ${jid}
█  📅 𝐂𝐫𝐞𝐚𝐭𝐞𝐝: ${created}
█  👤 𝐌𝐞𝐦𝐛𝐞𝐫𝐬: ${total}
█  🛡️ 𝐀𝐝𝐦𝐢𝐧𝐬: ${admins}
█  📝 𝐃𝐞𝐬𝐜: ${desc.slice(0, 100)}${desc.length > 100 ? '...' : ''}
█▬▬▬▬▬▬▬▬▬▬▬▬█`
        }, { quoted: msg });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Error: ${err.message}` }, { quoted: msg });
    }
};
