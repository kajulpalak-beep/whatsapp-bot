module.exports = function({ sock, models, Users, Threads, Currencies }) {
    const { jidNorm } = require('../../utility/utils.js');
    const logger = require('../../utility/logs.js');

    return async function({ msg }) {
        try {
            const reaction = msg.message?.reactionMessage;
            if (!reaction) return;

            const botID = sock.user?.id ? jidNorm(sock.user.id) : '';
            const reactionsData = global.client.handleReaction.get(botID) || [];
            if (!reactionsData.length) return;

            const reactionKey  = reaction.key?.id;
            if (!reactionKey) return;

            const idx = reactionsData.findIndex(r => r.messageID === reactionKey);
            if (idx < 0) return;

            const item = reactionsData[idx];
            const cmd  = global.client.commands.get(item.name);
            if (!cmd || typeof cmd.handleReaction !== 'function') return;

            const fs = require('fs-extra');
            const botsFile = JSON.parse(fs.readFileSync('bots.json', 'utf-8'));
            const botData  = botsFile.find(b => b.uid === botID);
            if (!botData) return;

            await cmd.handleReaction({
                sock, msg, models, Users, Threads, Currencies,
                handleReaction: item,
                prefix: botData.prefix,
                botname: botData.botname,
                botid: botID
            });
        } catch (err) {
            logger(`Reaction handler error: ${err.message}`, 'error');
        }
    };
};
