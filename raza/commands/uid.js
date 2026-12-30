module.exports.config = {
    name: 'uid',
    version: '1.0',
    permission: 0,
    category: 'info',
    cooldowns: 5,
    prefix: true,
    description: 'Get your WhatsApp JID / phone number'
};

module.exports.run = async function({ sock, msg }) {
    const jid      = msg.key.remoteJid;
    const senderID = msg.key.participant || msg.key.remoteJid;
    const phone    = senderID.split('@')[0].split(':')[0];
    const mentions = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

    if (mentions.length > 0) {
        let text = `█▬▬ஜ۩۞۩ஜ▬▬▬█\n\n█▬▬▬▬▬▬▬▬▬▬▬▬█\n█  📱 𝐔𝐬𝐞𝐫 𝐉𝐈𝐃𝐬:  █\n█▬▬▬▬▬▬▬▬▬▬▬▬█\n`;
        for (const m of mentions) {
            text += `█  • ${m.split('@')[0]}: ${m}\n`;
        }
        text += `█▬▬▬▬▬▬▬▬▬▬▬▬█`;
        return sock.sendMessage(jid, { text, mentions }, { quoted: msg });
    }

    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  📱 𝐘𝐨𝐮𝐫 𝐈𝐧𝐟𝐨  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  • 𝐏𝐡𝐨𝐧𝐞: +${phone}
█  • 𝐉𝐈𝐃: ${senderID}
█▬▬▬▬▬▬▬▬▬▬▬▬█`
    }, { quoted: msg });
};
