module.exports.config = {
    name: 'kick',
    version: '1.0',
    permission: 1,
    category: 'group',
    cooldowns: 5,
    prefix: true,
    description: 'Kick a user from the group'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid = msg.key.remoteJid;

    if (!jid.endsWith('@g.us'))
        return sock.sendMessage(jid, { text: '❌ This command only works in groups.' }, { quoted: msg });

    const mentions  = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const targetJid = mentions[0] || (args[0] ? args[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net' : null);

    if (!targetJid)
        return sock.sendMessage(jid, { text: '❌ Tag a user or provide a phone number to kick.' }, { quoted: msg });

    try {
        await sock.groupParticipantsUpdate(jid, [targetJid], 'remove');
        return sock.sendMessage(jid, {
            text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  ✅ 𝐔𝐬𝐞𝐫 𝐊𝐢𝐜𝐤𝐞𝐝  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  • @${targetJid.split('@')[0]} has been removed.
█▬▬▬▬▬▬▬▬▬▬▬▬█`,
            mentions: [targetJid]
        }, { quoted: msg });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Failed to kick: ${err.message}` }, { quoted: msg });
    }
};
