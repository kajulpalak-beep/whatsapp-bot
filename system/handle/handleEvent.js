module.exports = function({ sock, models, Users, Threads, Currencies }) {
    const logger  = require('../../utility/logs.js');
    const fs      = require('fs-extra');
    const { jidNorm } = require('../../utility/utils.js');

    return async function({ event, msg }) {
        const { events } = global.client;

        // msg = WhatsApp message object (messages.upsert)
        // event = group-participants.update event
        const isMsgEvent = !!msg;

        // For message events, resolve botid and prefix
        let botid = '', prefix = '.';
        if (isMsgEvent) {
            try {
                botid = sock.user?.id ? jidNorm(sock.user.id) : '';
                const bots    = JSON.parse(fs.readFileSync('bots.json', 'utf-8'));
                const botData = bots.find(b => b.uid === botid);
                prefix = botData?.prefix || '.';
            } catch {}
        }

        for (const [, mod] of events.entries()) {
            const evType = mod.config.type || 'participant';

            // message events only fire on messages.upsert
            if (isMsgEvent  && evType !== 'message') continue;
            // participant events only fire on group-participants.update
            if (!isMsgEvent && evType === 'message') continue;

            try {
                if (isMsgEvent) {
                    await mod.run({ sock, event: msg, msg, models, Users, Threads, Currencies, botid, prefix });
                } else {
                    await mod.run({ sock, event, models, Users, Threads, Currencies });
                }
            } catch (err) {
                logger(`Event error [${mod.config.name}]: ${err.message}`, 'error');
            }
        }
    };
};
