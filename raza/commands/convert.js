const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const fs     = require('fs-extra');
const path   = require('path');
const { execFile, execSync } = require('child_process');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');

let FFMPEG = '';
try {
    FFMPEG = execSync('which ffmpeg', { timeout: 3000 }).toString().trim();
} catch {
    FFMPEG = '/nix/store/y7m7h744qpw8hidkkxnhx7wzgv59w287-replit-runtime-path/bin/ffmpeg';
}

module.exports.config = {
    name: 'convert',
    version: '1.2',
    permission: 0,
    category: 'Media',
    cooldowns: 15,
    prefix: true,
    description: 'Convert video to audio (MP3). Reply to a video and use .convert'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;

    const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const vidMsg = msg.message?.videoMessage || quoted?.videoMessage;

    if (!vidMsg) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ℹ️ 𝐔𝐬𝐚𝐠𝐞: 𝐑𝐞𝐩𝐥𝐲 𝐭𝐨 𝐚 𝐯𝐢𝐝𝐞𝐨 𝐚𝐧𝐝 𝐮𝐬𝐞: .𝐜𝐨𝐧𝐯𝐞𝐫𝐭  █\n${BOX}`
        }, { quoted: msg });
    }

    if (!FFMPEG || !fs.existsSync(FFMPEG)) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐟𝐟𝐦𝐩𝐞𝐠 𝐧𝐨𝐭 𝐚𝐯𝐚𝐢𝐥𝐚𝐛𝐥𝐞 𝐨𝐧 𝐭𝐡𝐢𝐬 𝐬𝐞𝐫𝐯𝐞𝐫.  █\n${BOX}`
        }, { quoted: msg });
    }

    await sock.sendMessage(jid, {
        text: `${BORDER}\n\n${BOX}\n█  🎬 Converting Video → Audio...  █\n${BOX}`
    }, { quoted: msg });

    fs.ensureDirSync(CACHE_DIR);
    const stamp   = Date.now();
    const mp4Path = path.join(CACHE_DIR, `conv_${stamp}.mp4`);
    const mp3Path = path.join(CACHE_DIR, `conv_${stamp}.mp3`);

    try {
        const stream = await downloadContentFromMessage(vidMsg, 'video');
        let buf = Buffer.alloc(0);
        for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
        fs.writeFileSync(mp4Path, buf);

        await new Promise((resolve, reject) => {
            execFile(FFMPEG, [
                '-y', '-i', mp4Path,
                '-vn', '-acodec', 'libmp3lame', '-q:a', '2',
                mp3Path
            ], { timeout: 120000 }, (err) => {
                if (err) reject(err);
                else resolve();
            });
        });

        if (!fs.existsSync(mp3Path)) throw new Error('ffmpeg conversion failed');

        await sock.sendMessage(jid, {
            audio: fs.readFileSync(mp3Path),
            mimetype: 'audio/mpeg',
            ptt: false,
            caption: `${BORDER}\n\n${BOX}\n█  ✅ 𝐕𝐢𝐝𝐞𝐨 → 𝐀𝐮𝐝𝐢𝐨 𝐂𝐨𝐧𝐯𝐞𝐫𝐭𝐞𝐝!  █\n${BOX}`
        }, { quoted: msg });

        try { fs.unlinkSync(mp4Path); } catch {}
        try { fs.unlinkSync(mp3Path); } catch {}

    } catch (e) {
        console.log('[Convert error]', e.message);
        try { fs.unlinkSync(mp4Path); } catch {}
        try { fs.unlinkSync(mp3Path); } catch {}
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐂𝐨𝐧𝐯𝐞𝐫𝐬𝐢𝐨𝐧 𝐟𝐚𝐢𝐥𝐞𝐝: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
