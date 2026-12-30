module.exports.config = {
    name: 'info',
    version: '1.0',
    permission: 0,
    category: 'info',
    cooldowns: 10,
    prefix: true,
    description: 'Show bot information and developer details'
};

module.exports.run = async function({ sock, msg, botname }) {
    const jid        = msg.key.remoteJid;
    const uptime     = global.utils.formatUptime(process.uptime() | 0);
    const totalBots  = global.client.accounts.size;
    const totalCmds  = global.client.commands.size;
    const totalEvnts = global.client.events.size;

    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  🤖 ${botname}  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  👨‍💻 𝐃𝐞𝐯𝐞𝐥𝐨𝐩𝐞𝐫: 𝐊𝐚𝐬𝐡𝐢𝐟 𝐑𝐚𝐳𝐚
█  ❤️ 𝐌𝐚𝐝𝐞 𝐰𝐢𝐭𝐡 𝐋𝐨𝐯𝐞
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  📊 𝐒𝐭𝐚𝐭𝐬:
█  • 𝐀𝐜𝐭𝐢𝐯𝐞 𝐁𝐨𝐭𝐬: ${totalBots}
█  • 𝐂𝐨𝐦𝐦𝐚𝐧𝐝𝐬: ${totalCmds}
█  • 𝐄𝐯𝐞𝐧𝐭𝐬: ${totalEvnts}
█  • 𝐔𝐩𝐭𝐢𝐦𝐞: ${uptime}
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  🔗 𝐋𝐢𝐧𝐤𝐬:
█  • 𝐖𝐡𝐚𝐭𝐬𝐀𝐩𝐩: https://chat.whatsapp.com/E1zXpZkMSGAIBfPdbD86QM
█  • 𝐂𝐡𝐚𝐧𝐧𝐞𝐥: https://whatsapp.com/channel/0029Vb7kBXEGOj9sVyONPH0r
█  • 𝐅𝐚𝐜𝐞𝐛𝐨𝐨𝐤: https://www.facebook.com/imkashifraza
█▬▬▬▬▬▬▬▬▬▬▬▬█`
    }, { quoted: msg });
};
