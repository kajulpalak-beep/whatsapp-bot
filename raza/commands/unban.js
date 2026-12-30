module.exports.config = {
    name: 'unban',
    version: '1.0',
    permission: 2,
    category: 'admin',
    cooldowns: 5,
    prefix: true,
    description: 'Unban a user (admin only)'
};

module.exports.run = async function({ sock, msg, args, Users }) {
    const jid      = msg.key.remoteJid;
    const mentions = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const targetJid = mentions[0] || (args[0] ? (args[0].includes('@') ? args[0] : args[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net') : null);

    if (!targetJid)
        return sock.sendMessage(jid, {
            text: '❌ Tag a user or provide a phone number to unban.'
        }, { quoted: msg });

    global.data.userBanned.delete(targetJid);
    global.data.userBanned.delete(targetJid.split('@')[0]);
    try { await Users.setData(targetJid, { data: { banned: false, reason: '', dateAdded: '' } }); } catch {}

    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  ✅ 𝐔𝐬𝐞𝐫 𝐔𝐧𝐛𝐚𝐧𝐧𝐞𝐝  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  • 𝐔𝐬𝐞𝐫: @${targetJid.split('@')[0]}
█▬▬▬▬▬▬▬▬▬▬▬▬█`,
        mentions: [targetJid]
    }, { quoted: msg });
};
