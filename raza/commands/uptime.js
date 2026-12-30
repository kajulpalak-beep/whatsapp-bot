module.exports.config = {
    name: 'uptime',
    version: '1.0',
    permission: 0,
    category: 'info',
    cooldowns: 5,
    prefix: true,
    description: 'Check how long the bot has been running'
};

module.exports.run = async function({ sock, msg, botid }) {
    const jid     = msg.key.remoteJid;
    const account = global.client.accounts.get(botid);
    const uptime  = global.utils.formatUptime(account ? account.time : 0);
    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  ⏰ 𝐔𝐩𝐭𝐢𝐦𝐞  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  ${uptime}
█▬▬▬▬▬▬▬▬▬▬▬▬█`
    }, { quoted: msg });
};
