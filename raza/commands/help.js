module.exports.config = {
    name: 'help',
    version: '1.0',
    permission: 0,
    category: 'info',
    cooldowns: 5,
    prefix: true,
    description: 'List all commands or get info about a specific command'
};

module.exports.run = async function({ sock, msg, args, prefix, botname }) {
    const { commands } = global.client;
    const jid = msg.key.remoteJid;

    if (args[0]) {
        const cmd = commands.get(args[0].toLowerCase());
        if (!cmd)
            return sock.sendMessage(jid, {
                text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  ❌ 𝐂𝐨𝐦𝐦𝐚𝐧𝐝 "${args[0]}" 𝐧𝐨𝐭 𝐟𝐨𝐮𝐧𝐝.  █
█▬▬▬▬▬▬▬▬▬▬▬▬█`
            }, { quoted: msg });

        const c = cmd.config;
        return sock.sendMessage(jid, {
            text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  📖 𝐂𝐨𝐦𝐦𝐚𝐧𝐝 𝐈𝐧𝐟𝐨  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  • 𝐍𝐚𝐦𝐞: ${c.name}
█  • 𝐂𝐚𝐭𝐞𝐠𝐨𝐫𝐲: ${c.category}
█  • 𝐃𝐞𝐬𝐜: ${c.description || 'No description'}
█  • 𝐂𝐨𝐨𝐥𝐝𝐨𝐰𝐧: ${c.cooldowns || 1}s
█  • 𝐏𝐞𝐫𝐦𝐢𝐬𝐬𝐢𝐨𝐧: ${c.permission || 0}
█▬▬▬▬▬▬▬▬▬▬▬▬█`
        }, { quoted: msg });
    }

    const categories = {};
    for (const [name, cmd] of commands.entries()) {
        const cat = cmd.config.category || 'misc';
        if (!categories[cat]) categories[cat] = [];
        categories[cat].push(name);
    }

    let text = `█▬▬ஜ۩۞۩ஜ▬▬▬█\n\n`;
    text += `█▬▬▬▬▬▬▬▬▬▬▬▬█\n`;
    text += `█  🤖 𝐃𝐞𝐚𝐝𝐥𝐲𝐃𝐞𝐯 𝐌𝐃 𝐁𝐨𝐭  █\n`;
    text += `█  ❤️ 𝐌𝐚𝐝𝐞 𝐛𝐲 𝐊𝐚𝐬𝐡𝐢𝐟 𝐑𝐚𝐳𝐚  █\n`;
    text += `█  𝐏𝐫𝐞𝐟𝐢𝐱: ${prefix}  █\n`;
    text += `█▬▬▬▬▬▬▬▬▬▬▬▬█\n\n`;

    for (const [cat, cmds] of Object.entries(categories)) {
        text += `█  📁 ${cat.toUpperCase()}\n`;
        text += cmds.map(c => `█    ${prefix}${c}`).join('\n') + '\n\n';
    }

    text += `█▬▬▬▬▬▬▬▬▬▬▬▬█\n`;
    text += `█  💡 𝐔𝐬𝐞 ${prefix}𝐡𝐞𝐥𝐩 <𝐜𝐨𝐦𝐦𝐚𝐧𝐝> 𝐟𝐨𝐫 𝐝𝐞𝐭𝐚𝐢𝐥𝐬.  █\n`;
    text += `█▬▬▬▬▬▬▬▬▬▬▬▬█`;

    return sock.sendMessage(jid, { text }, { quoted: msg });
};
