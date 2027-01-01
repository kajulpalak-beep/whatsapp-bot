/**
 * ytformat event — YouTube format-selection replies catch karta hai
 * ---------------------------------------------------------------
 * Jab video command / autodownload format prompt bhejta hai, user
 * is message ka reply karke number/quality bhejta hai (bina prefix).
 * Ye event har message pe check karta hai — pending request hai aur
 * body valid choice hai to:
 *   1. Prompt message UNSAND (delete)
 *   2. Download start
 *   3. Video/audio send
 */

const ytFlow = require('../../system/ytFlow.js');

module.exports.config = {
    name: 'ytformat',
    version: '1.0',
    type: 'message',
    description: 'YouTube format selection replies handle karta hai'
};

module.exports.run = async function({ sock, msg, botid, prefix }) {
    try {
        if (!msg?.message || !msg?.key?.remoteJid) return;

        // Commands (prefix wale) yahan nahi aate — handleCommand sambhalta hai
        const body = (
            msg.message.conversation ||
            msg.message.extendedTextMessage?.text ||
            ''
        ).trim();
        if (!body) return;

        // Prefix se shuru ho to command hai — skip
        if (prefix && body.startsWith(prefix)) return;

        const chatJid  = msg.key.remoteJid;
        const senderJid = msg.key.participant || msg.key.remoteJid;

        // Is user ki pending format request hai?
        const entry = ytFlow.getPending(botid, chatJid, senderJid);
        if (!entry) return;

        // Choice parse karo
        const parsed = ytFlow.parseChoice(body, entry.choices);
        if (!parsed) return; // valid choice nahi — kuch mat karo (user baat kar raha hai)

        // Pending clear (ek hi baar process ho)
        ytFlow.clearPending(botid, chatJid, senderJid);

        // Prompt delete + download + send
        await ytFlow.processChoice(sock, entry, parsed, msg);
    } catch (e) {
        console.log('[ytformat event error]', e.message);
    }
};
