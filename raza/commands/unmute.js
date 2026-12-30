module.exports.config = {
    name: 'unmute',
    version: '1.0',
    permission: 2,
    category: 'group',
    cooldowns: 3,
    prefix: true,
    description: 'Unmute group (all members can send messages)'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) {
        return sock.sendMessage(jid, { text: '❌ Groups only!' }, { quoted: msg });
    }

    try {
        await sock.groupSettingUpdate(jid, 'not_announcement');
        return sock.sendMessage(jid, {
            text: '🔊 *Group unmuted!* Ab sab log message bhej sakte hain.'
        }, { quoted: msg });
    } catch (err) {
        return sock.sendMessage(jid, { text: `❌ Error: ${err.message}` }, { quoted: msg });
    }
};
