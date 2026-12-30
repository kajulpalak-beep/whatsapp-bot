module.exports = function({ sock, models, Users, Threads, Currencies }) {
    const { jidNorm } = require('../../utility/utils.js');

    return async function({ msg }) {
        const contextInfo = msg.message?.extendedTextMessage?.contextInfo;
        if (!contextInfo?.quotedMessage) return;

        const quotedId = contextInfo.stanzaId;
        if (!quotedId) return;

        const botID = sock.user?.id ? jidNorm(sock.user.id) : '';
        const replies = global.client.handleReply.get(botID) || [];
        const idx = replies.findIndex(r => r.messageID === quotedId);
        if (idx === -1) return;

        const handler = replies[idx];
        replies.splice(idx, 1);

        const { commands } = global.client;
        const cmd = commands.get(handler.name);
        if (!cmd || typeof cmd.handleReply !== 'function') return;

        const fs = require('fs-extra');
        const botsFile = JSON.parse(fs.readFileSync('bots.json', 'utf-8'));
        const botData  = botsFile.find(b => b.uid === botID);
        if (!botData) return;

        try {
            await cmd.handleReply({
                sock, msg, models, Users, Threads, Currencies,
                handleReply: handler,
                prefix: botData.prefix,
                botname: botData.botname,
                botid: botID
            });
        } catch (err) {
            const logger = require('../../utility/logs.js');
            logger(`Reply handler error: ${err.message}`, 'error');
        }
    };
};
