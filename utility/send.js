module.exports = {
    reply: async function(sock, text, msg) {
        return sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
    },
    message: async function(sock, text, jid) {
        return sock.sendMessage(jid, { text });
    },
    react: async function(sock, emoji, msg) {
        return sock.sendMessage(msg.key.remoteJid, { react: { text: emoji, key: msg.key } });
    },
    image: async function(sock, jid, buffer, caption, msg) {
        const opts = { image: buffer, caption: caption || '' };
        if (msg) return sock.sendMessage(jid, opts, { quoted: msg });
        return sock.sendMessage(jid, opts);
    }
};
