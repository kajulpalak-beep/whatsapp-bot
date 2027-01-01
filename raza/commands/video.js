const ytApi  = require('../../system/ytApi.js');
const ytFlow = require('../../system/ytFlow.js');

const BORDER = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX    = '█▬▬▬▬▬▬▬▬▬▬▬▬█';

module.exports.config = {
    name: 'video',
    version: '6.0',
    permission: 0,
    category: 'Media',
    cooldowns: 10,
    prefix: true,
    description: 'YouTube video with format selection. Usage: .video <title or URL>'
};

module.exports.run = async function({ sock, msg, args, botid }) {
    const jid = msg.key.remoteJid;

    if (!args.length) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Usage: .video <title or URL>  █\n${BOX}`
        }, { quoted: msg });
    }

    let ytUrl  = args[0];
    let title  = args.join(' ');

    // Naam se search (npm yt-search — timeout-protected wrapper)
    if (!ytUrl.match(/youtu/)) {
        try {
            const r = await ytApi.searchYouTube(args.join(' '));
            const v = r.videos[0];
            if (!v) throw new Error('No results found');
            ytUrl  = v.url;
            title  = v.title;
        } catch (e) {
            return sock.sendMessage(jid, {
                text: `${BORDER}\n\n${BOX}\n█  ❌ Video not found: ${e.message}  █\n${BOX}`
            }, { quoted: msg });
        }
    }

    const senderJid = msg.key.participant || msg.key.remoteJid;

    try {
        // Info fetch + format prompt (sizes ke sath)
        // User reply karega to ytformat event download karega
        await ytFlow.askFormat(sock, jid, botid, senderJid, ytUrl, { title });
    } catch (e) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
