module.exports = function({ sock, Threads, Users, Currencies, models }) {
    const logger = require('../../utility/logs.js');
    const { jidNorm, isGroup } = require('../../utility/utils.js');

    return async function({ msg }) {
        try {
            const { autocreatedb } = global.config;
            if (!autocreatedb) return;

            const senderID = msg.key.participant || msg.key.remoteJid;
            const threadID = msg.key.remoteJid;
            const botID    = sock.user?.id ? jidNorm(sock.user.id) : '';

            if (!senderID || !threadID) return;

            const { allUserID, allCurrenciesID, allThreadID, userName } = global.data;
            const botThreads = allThreadID.get(botID) || [];

            if (!allUserID.includes(senderID)) {
                await Users.createData(senderID, { name: jidNorm(senderID), data: {} });
                allUserID.push(senderID);
                userName.set(senderID, jidNorm(senderID));
            }

            if (!allCurrenciesID.includes(senderID)) {
                await Currencies.createData(senderID, { data: {} });
                allCurrenciesID.push(senderID);
            }

            if (isGroup(threadID) && !botThreads.includes(threadID)) {
                await Threads.createData(threadID, { data: {} });
                botThreads.push(threadID);
                if (!allThreadID.has(botID)) allThreadID.set(botID, []);
                allThreadID.get(botID).push(threadID);
            }
        } catch (err) {
            logger(`handleCreateDatabase error: ${err.message}`, 'error');
        }
    };
};
