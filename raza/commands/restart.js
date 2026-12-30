module.exports.config = {
    name: 'restart',
    version: '1.0',
    permission: 2,
    category: 'admin',
    cooldowns: 10,
    prefix: true,
    description: 'Restart the bot (admin only)'
};

module.exports.run = async function({ sock, msg, botid }) {
    const jid = msg.key.remoteJid;
    await sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  🔄 𝐑𝐞𝐬𝐭𝐚𝐫𝐭𝐢𝐧𝐠 𝐛𝐨𝐭...  █
█▬▬▬▬▬▬▬▬▬▬▬▬█`
    }, { quoted: msg });

    try {
        await global.utils.restartBot(botid, jid);
    } catch (err) {
        await sock.sendMessage(jid, { text: `❌ Restart failed: ${err.message}` });
    }
};
