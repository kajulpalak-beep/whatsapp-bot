module.exports.config = {
    name: 'contact',
    version: '1.0',
    permission: 0,
    category: 'info',
    cooldowns: 5,
    prefix: true,
    description: 'Developer contact information'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;
    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  📇 𝐂𝐨𝐧𝐭𝐚𝐜𝐭 𝐈𝐧𝐟𝐨  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  👨‍💻 𝐍𝐚𝐦𝐞: 𝐊𝐚𝐬𝐡𝐢𝐟 𝐑𝐚𝐳𝐚
█  📱 𝐖𝐀: +92 312 7474950
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  🔗 𝐋𝐢𝐧𝐤𝐬:
█  • 𝐅𝐚𝐜𝐞𝐛𝐨𝐨𝐤: https://www.facebook.com/imkashifraza
█  • 𝐖𝐀 𝐆𝐫𝐨𝐮𝐩: https://chat.whatsapp.com/E1zXpZkMSGAIBfPdbD86QM
█  • 𝐂𝐡𝐚𝐧𝐧𝐞𝐥: https://whatsapp.com/channel/0029Vb7kBXEGOj9sVyONPH0r
█▬▬▬▬▬▬▬▬▬▬▬▬█`
    }, { quoted: msg });
};
