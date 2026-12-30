module.exports.config = {
    name: 'ban',
    version: '1.0',
    permission: 2,
    category: 'admin',
    cooldowns: 5,
    prefix: true,
    description: 'Ban a user from using the bot (admin only)'
};

module.exports.run = async function({ sock, msg, args, Users }) {
    const jid      = msg.key.remoteJid;
    const mentions = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const targetJid = mentions[0] || (args[0] ? (args[0].includes('@') ? args[0] : args[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net') : null);

    if (!targetJid)
        return sock.sendMessage(jid, {
            text: '❌ Tag a user or provide a phone number to ban.'
        }, { quoted: msg });

    const reason    = args.slice(mentions.length ? 0 : 1).join(' ') || 'No reason provided';
    const dateAdded = new Date().toLocaleString();

    global.data.userBanned.set(targetJid, { reason, dateAdded });
    try { await Users.setData(targetJid, { data: { banned: true, reason, dateAdded } }); } catch {}

    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  ✅ 𝐔𝐬𝐞𝐫 𝐁𝐚𝐧𝐧𝐞𝐝  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  • 𝐔𝐬𝐞𝐫: @${targetJid.split('@')[0]}
█  • 𝐑𝐞𝐚𝐬𝐨𝐧: ${reason}
█▬▬▬▬▬▬▬▬▬▬▬▬█`,
        mentions: [targetJid]
    }, { quoted: msg });
};
