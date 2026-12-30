if (!global.sanaStatus) global.sanaStatus = new Map();

module.exports.config = {
    name: 'sana',
    version: '1.1',
    permission: 1,
    category: 'AI',
    cooldowns: 3,
    prefix: true,
    description: 'Sana AI on/off toggle. Default: OFF'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid    = msg.key.remoteJid;
    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
        global.sanaStatus.set(jid, true);
        return sock.sendMessage(jid, { text: '✅ Sana AI is now ON! She will reply to messages 😊' }, { quoted: msg });
    }
    if (action === 'off') {
        global.sanaStatus.set(jid, false);
        return sock.sendMessage(jid, { text: '❌ Sana AI is now OFF. She will stay quiet 😶' }, { quoted: msg });
    }
    const status = global.sanaStatus.get(jid) === true ? '✅ ON' : '❌ OFF (default)';
    return sock.sendMessage(jid, { text: `Sana AI status: ${status}\n\nUsage: .sana on | .sana off` }, { quoted: msg });
};
