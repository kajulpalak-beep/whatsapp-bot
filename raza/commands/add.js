module.exports.config = {
    name: 'add',
    version: '1.0',
    permission: 1,
    category: 'group',
    cooldowns: 5,
    prefix: true,
    description: 'Add a user to the group'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid = msg.key.remoteJid;

    if (!jid.endsWith('@g.us'))
        return sock.sendMessage(jid, { text: '❌ This command only works in groups.' }, { quoted: msg });

    const phone = args[0]?.replace(/[^0-9]/g, '');
    if (!phone)
        return sock.sendMessage(jid, {
            text: `❌ Provide a phone number.\nExample: .add 923001234567`
        }, { quoted: msg });

    const targetJid = `${phone}@s.whatsapp.net`;
    try {
        const result = await sock.groupParticipantsUpdate(jid, [targetJid], 'add');
        const status = result?.[0]?.status;
        if (status === '403') {
            return sock.sendMessage(jid, {
                text: `❌ Cannot add @${phone} - privacy settings blocked.`,
                mentions: [targetJid]
            }, { quoted: msg });
        }
        return sock.sendMessage(jid, {
            text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  ✅ 𝐔𝐬𝐞𝐫 𝐀𝐝𝐝𝐞𝐝  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  • @${phone} added to group.
█▬▬▬▬▬▬▬▬▬▬▬▬█`,
            mentions: [targetJid]
        }, { quoted: msg });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Failed to add: ${err.message}` }, { quoted: msg });
    }
};
