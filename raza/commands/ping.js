module.exports.config = {
    name: 'ping',
    version: '1.0',
    permission: 0,
    category: 'info',
    cooldowns: 3,
    prefix: true,
    description: 'Check bot response time'
};

module.exports.run = async function({ sock, msg }) {
    const jid   = msg.key.remoteJid;
    const start = Date.now();
    const latency = Date.now() - start;
    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  🏓 𝐏𝐨𝐧𝐠!  █
█  ⚡ 𝐋𝐚𝐭𝐞𝐧𝐜𝐲: ${latency}𝐦𝐬  █
█▬▬▬▬▬▬▬▬▬▬▬▬█`
    }, { quoted: msg });
};
