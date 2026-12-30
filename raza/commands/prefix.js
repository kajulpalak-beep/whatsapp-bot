module.exports.config = {
    name: 'prefix',
    version: '1.0',
    permission: 0,
    category: 'info',
    cooldowns: 5,
    prefix: true,
    description: 'Show the bot prefix'
};

module.exports.run = async function({ sock, msg, prefix, botname }) {
    const jid = msg.key.remoteJid;
    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  🤖 ${botname}  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  📌 𝐏𝐫𝐞𝐟𝐢𝐱: *${prefix}*
█  💡 𝐓𝐫𝐲: ${prefix}help
█▬▬▬▬▬▬▬▬▬▬▬▬█`
    }, { quoted: msg });
};
