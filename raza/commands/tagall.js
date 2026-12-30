module.exports.config = {
    name: 'tagall',
    version: '1.0',
    permission: 1,
    category: 'group',
    cooldowns: 10,
    prefix: true,
    description: 'Tag all members in the group'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) {
        return sock.sendMessage(jid, { text: '❌ Ye command sirf groups mein kaam karta hai!' }, { quoted: msg });
    }

    try {
        const meta    = await sock.groupMetadata(jid);
        const members = meta.participants.map(p => p.id);
        const message = args.join(' ') || '📢 Everyone!';

        const mentionText = members.map(m => `@${m.split('@')[0]}`).join(' ');
        const text = `📢 *${message}*\n\n${mentionText}`;

        return sock.sendMessage(jid, { text, mentions: members }, { quoted: msg });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Error: ${err.message}` }, { quoted: msg });
    }
};
