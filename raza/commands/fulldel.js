const store = require('../../system/mongoFiles.js');

module.exports.config = {
    name: 'fulldel',
    version: '1.0',
    permission: 2,
    category: 'files',
    cooldowns: 5,
    prefix: true,
    description: 'Delete ALL uploaded files from the database (every folder)'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;

    try {
        const { per, total } = await store.deleteAll();

        return sock.sendMessage(jid, {
            text:
`🗑️ *Sab files delete ho gayin!*

📄 sip  : ${per.sip} files
📄 hc   : ${per.hc} files
📄 ziv  : ${per.ziv} files
📄 dark : ${per.dark} files

❌ Total deleted: *${total} files*`
        }, { quoted: msg });

    } catch (err) {
        store.reset();
        return sock.sendMessage(jid, {
            text: `❌ Delete fail: ${err.message}`
        }, { quoted: msg });
    }
};
