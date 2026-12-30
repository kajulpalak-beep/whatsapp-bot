if (!global.monaStatus) global.monaStatus = new Map();

module.exports.config = {
    name: 'mona',
    version: '1.1',
    permission: 2,
    category: 'AI',
    cooldowns: 3,
    prefix: true,
    description: 'Mona AI on/off toggle. Default: OFF'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid    = msg.key.remoteJid;
    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
        global.monaStatus.set(jid, true);
        return sock.sendMessage(jid, { text: '✅ Mona AI is now ON! She will reply to messages 😄' }, { quoted: msg });
    }
    if (action === 'off') {
        global.monaStatus.set(jid, false);
        return sock.sendMessage(jid, { text: '❌ Mona AI is now OFF. She will stay quiet 😶' }, { quoted: msg });
    }
    const status = global.monaStatus.get(jid) === true ? '✅ ON' : '❌ OFF (default)';
    return sock.sendMessage(jid, { text: `Mona AI status: ${status}\n\nUsage: .mona on | .mona off` }, { quoted: msg });
};
