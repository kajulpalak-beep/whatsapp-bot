module.exports.config = {
    name: 'delete',
    aliases: ['del', 'd'],
    version: '1.0',
    permission: 2,
    category: 'group',
    cooldowns: 3,
    prefix: true,
    description: "Delete bot's replied message"
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;
    const ctx = msg.message?.extendedTextMessage?.contextInfo;

    if (!ctx?.stanzaId) {
        return sock.sendMessage(jid, { text: '❌ Reply to a message to delete it!' }, { quoted: msg });
    }

    try {
        await sock.sendMessage(jid, {
            delete: {
                remoteJid: jid,
                fromMe: true,
                id: ctx.stanzaId,
                participant: ctx.participant
            }
        });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Could not delete: ${err.message}` }, { quoted: msg });
    }
};
