module.exports.config = {
    name: 'botstatus',
    version: '1.0',
    permission: 0,
    category: 'info',
    cooldowns: 5,
    prefix: true,
    description: 'Show bot status and statistics'
};

module.exports.run = async function({ sock, msg, botid, botname }) {
    const jid        = msg.key.remoteJid;
    const account    = global.client.accounts.get(botid);
    const uptime     = global.utils.formatUptime(account ? account.time : 0);
    const totalCmds  = global.client.commands.size;
    const totalEvnts = global.client.events.size;
    const totalBots  = global.client.accounts.size;

    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  🤖 ${botname}  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  ✅ 𝐒𝐭𝐚𝐭𝐮𝐬: Online
█  ⏰ 𝐔𝐩𝐭𝐢𝐦𝐞: ${uptime}
█  📦 𝐂𝐨𝐦𝐦𝐚𝐧𝐝𝐬: ${totalCmds}
█  ⚡ 𝐄𝐯𝐞𝐧𝐭𝐬: ${totalEvnts}
█  🔢 𝐀𝐜𝐭𝐢𝐯𝐞 𝐁𝐨𝐭𝐬: ${totalBots}
█▬▬▬▬▬▬▬▬▬▬▬▬█`
    }, { quoted: msg });
};
