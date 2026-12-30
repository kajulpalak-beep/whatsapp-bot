module.exports.config = {
    name: 'spam',
    version: '1.0',
    permission: 2,
    category: 'fun',
    cooldowns: 10,
    prefix: true,
    description: 'Send repeated messages (admin only)'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid   = msg.key.remoteJid;
    const count = Math.min(parseInt(args[0]) || 5, 20);
    const text  = args.slice(1).join(' ') || '💬 DeadlyDev MD Bot Spam!';

    for (let i = 0; i < count; i++) {
        await sock.sendMessage(jid, { text: `[${i + 1}/${count}] ${text}` });
        await new Promise(r => setTimeout(r, 500));
    }
};
