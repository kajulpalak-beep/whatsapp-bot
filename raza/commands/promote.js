module.exports.config = {
    name: 'promote',
    version: '1.0',
    permission: 2,
    category: 'group',
    cooldowns: 3,
    prefix: true,
    description: 'Promote a member to group admin'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) {
        return sock.sendMessage(jid, { text: '❌ Groups only!' }, { quoted: msg });
    }

    const ctx = msg.message?.extendedTextMessage?.contextInfo;
    const mentioned = ctx?.mentionedJid || [];
    const quotedPart = ctx?.participant;
    const targets = mentioned.length ? mentioned : (quotedPart ? [quotedPart] : []);

    if (!targets.length) {
        return sock.sendMessage(jid, { text: '❌ Mention someone or reply to their message to promote them!' }, { quoted: msg });
    }

    try {
        await sock.groupParticipantsUpdate(jid, targets, 'promote');
        const names = targets.map(t => `@${t.split('@')[0]}`).join(', ');
        return sock.sendMessage(jid, {
            text: `✅ *${names}* has been promoted to admin!`,
            mentions: targets
        }, { quoted: msg });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Error: ${err.message}` }, { quoted: msg });
    }
};
