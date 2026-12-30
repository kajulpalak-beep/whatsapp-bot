module.exports.config = {
    name: 'alive',
    version: '1.0',
    permission: 0,
    category: 'info',
    cooldowns: 5,
    prefix: true,
    description: 'Check if the bot is alive and running'
};

module.exports.run = async function({ sock, msg, botname }) {
    const jid    = msg.key.remoteJid;
    const uptime = global.utils.formatUptime(process.uptime() | 0);
    const mem    = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
    const cmds   = global.client.commands.size;

    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  ✅ 𝐈'𝐦 𝐀𝐥𝐢𝐯𝐞!  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  🤖 𝐁𝐨𝐭: ${botname}
█  ⏱️ 𝐔𝐩𝐭𝐢𝐦𝐞: ${uptime}
█  💾 𝐌𝐞𝐦𝐨𝐫𝐲: ${mem} MB
█  📦 𝐂𝐨𝐦𝐦𝐚𝐧𝐝𝐬: ${cmds}
█  ❤️ 𝐁𝐲 𝐊𝐚𝐬𝐡𝐢𝐟 𝐑𝐚𝐳𝐚
█▬▬▬▬▬▬▬▬▬▬▬▬█`
    }, { quoted: msg });
};
