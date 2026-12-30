module.exports.config = {
    name: 'autoreact',
    aliases: ['ar', 'reaction'],
    version: '1.0',
    permission: 2,
    category: 'admin',
    cooldowns: 3,
    prefix: true,
    description: 'Toggle auto-reaction on every message'
};

module.exports.run = async function({ sock, msg, args, botid }) {
    const fs   = require('fs-extra');
    const path = require('path');
    const jid  = msg.key.remoteJid;

    const sub = (args[0] || '').toLowerCase();
    if (!['on', 'off'].includes(sub)) {
        return sock.sendMessage(jid, {
            text: `⚡ *Auto-React Mode*\n\nUsage:\n• *.autoreact on* — React with emoji on every message\n• *.autoreact off* — Disable auto-react`
        }, { quoted: msg });
    }

    try {
        const botsPath = path.join(process.cwd(), 'bots.json');
        const bots     = JSON.parse(fs.readFileSync(botsPath, 'utf-8'));
        const idx      = bots.findIndex(b => b.uid === botid);
        if (idx === -1) return sock.sendMessage(jid, { text: '❌ Bot data not found.' }, { quoted: msg });

        bots[idx].autoreact = sub === 'on';
        fs.writeFileSync(botsPath, JSON.stringify(bots, null, 2));
        delete require.cache[require.resolve(botsPath)];

        const status = sub === 'on' ? '✅ ON' : '❌ OFF';
        return sock.sendMessage(jid, {
            text: `⚡ *Auto-React: ${status}*\n\n` +
                  (sub === 'on'
                    ? '✅ Bot will now react to every incoming message with a random emoji.'
                    : '🔕 Auto-react has been disabled.')
        }, { quoted: msg });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Error: ${err.message}` }, { quoted: msg });
    }
};
