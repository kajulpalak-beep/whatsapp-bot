module.exports.config = {
    name: 'tid',
    version: '1.0',
    permission: 0,
    category: 'info',
    cooldowns: 5,
    prefix: true,
    description: 'Get the current chat / group JID'
};

module.exports.run = async function({ sock, msg }) {
    const jid  = msg.key.remoteJid;
    const type = jid.endsWith('@g.us') ? 'Group' : 'Private Chat';
    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  🆔 𝐂𝐡𝐚𝐭 𝐈𝐃  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  • 𝐓𝐲𝐩𝐞: ${type}
█  • 𝐉𝐈𝐃: ${jid}
█▬▬▬▬▬▬▬▬▬▬▬▬█`
    }, { quoted: msg });
};
