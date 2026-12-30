module.exports.config = {
    name: 'setprefix',
    version: '1.0',
    permission: 2,
    category: 'admin',
    cooldowns: 5,
    prefix: true,
    description: 'Change the bot prefix (admin only)'
};

module.exports.run = async function({ sock, msg, args, botid }) {
    const jid       = msg.key.remoteJid;
    const newPrefix = args[0];

    if (!newPrefix || newPrefix.length > 5)
        return sock.sendMessage(jid, { text: '❌ Invalid prefix. Max 5 characters.' }, { quoted: msg });

    const fs   = require('fs-extra');
    const bots = JSON.parse(fs.readFileSync('bots.json', 'utf-8'));
    const idx  = bots.findIndex(b => b.uid === botid);
    if (idx === -1) return sock.sendMessage(jid, { text: '❌ Bot not found.' }, { quoted: msg });

    bots[idx].prefix = newPrefix;
    fs.writeFileSync('bots.json', JSON.stringify(bots, null, 2));

    return sock.sendMessage(jid, {
        text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  ✅ 𝐏𝐫𝐞𝐟𝐢𝐱 𝐔𝐩𝐝𝐚𝐭𝐞𝐝  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  📌 𝐍𝐞𝐰 𝐏𝐫𝐞𝐟𝐢𝐱: *${newPrefix}*
█▬▬▬▬▬▬▬▬▬▬▬▬█`
    }, { quoted: msg });
};
