const moment = require('moment-timezone');

function jidNorm(jid) {
    if (!jid) return '';
    return jid.split('@')[0].split(':')[0];
}

function isGroup(jid) {
    return jid && jid.endsWith('@g.us');
}

function getBody(msg) {
    let m = msg.message;
    m = m?.ephemeralMessage?.message || m?.viewOnceMessage?.message || m?.viewOnceMessageV2?.message || m?.deviceSentMessage?.message || m;
    if (!m) return '';
    return (
        m.conversation ||
        m.extendedTextMessage?.text ||
        m.imageMessage?.caption ||
        m.videoMessage?.caption ||
        m.documentMessage?.caption ||
        m.buttonsResponseMessage?.selectedDisplayText ||
        m.listResponseMessage?.title ||
        ''
    );
}

function getSenderID(msg) {
    return msg.key.participant || msg.key.remoteJid;
}

function getMentions(msg) {
    return msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
}

module.exports = {
    getTime: () => moment.tz('Asia/Karachi').format('HH:mm:ss DD/MM/YYYY'),
    sleep: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
    jidNorm,
    isGroup,
    getBody,
    getSenderID,
    getMentions,
    formatUptime: function(seconds) {
        const d = Math.floor(seconds / 86400);
        const h = Math.floor((seconds % 86400) / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        if (d > 0) return `${d}d ${h}h ${m}m ${s}s`;
        if (h > 0) return `${h}h ${m}m ${s}s`;
        if (m > 0) return `${m}m ${s}s`;
        return `${s}s`;
    }
};
