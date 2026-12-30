module.exports.config = {
    name: 'inbox',
    aliases: ['privatemode', 'pm'],
    version: '1.0',
    permission: 2,
    category: 'admin',
    cooldowns: 3,
    prefix: true,
    description: 'Turn bot inbox (private chat) mode on or off'
};

module.exports.run = async function({ sock, msg, args, botid }) {
    const fs   = require('fs-extra');
    const path = require('path');
    const jid  = msg.key.remoteJid;

    const sub = (args[0] || '').toLowerCase();
    if (!['on', 'off'].includes(sub)) {
        return sock.sendMessage(jid, {
            text: `📬 *Inbox (Private) Mode*\n\nUsage:\n• *.inbox on* — Bot responds in DMs too\n• *.inbox off* — Bot works in groups only\n\n_(Admins always have DM access)_`
        }, { quoted: msg });
    }

    try {
        const botsPath = path.join(process.cwd(), 'bots.json');
        const bots     = JSON.parse(fs.readFileSync(botsPath, 'utf-8'));
        const idx      = bots.findIndex(b => b.uid === botid);
        if (idx === -1) return sock.sendMessage(jid, { text: '❌ Bot data not found.' }, { quoted: msg });

        bots[idx].allowinbox = sub === 'on';
        fs.writeFileSync(botsPath, JSON.stringify(bots, null, 2));
        delete require.cache[require.resolve(botsPath)];

        const status = sub === 'on' ? '✅ ON' : '❌ OFF';
        return sock.sendMessage(jid, {
            text: `📬 *Inbox Mode: ${status}*\n\n` +
                  (sub === 'on'
                    ? '✅ Bot will now accept commands in DMs (private chat) too.'
                    : '🔒 Bot will now only accept commands in groups.\n_(Admins retain DM access)_')
        }, { quoted: msg });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Error: ${err.message}` }, { quoted: msg });
    }
};
