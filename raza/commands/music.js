const fs     = require('fs-extra');
const path   = require('path');
const yts    = require('yt-search');
const { execFile, execSync } = require('child_process');
const ytApi  = require('../../system/ytApi.js');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');

let FFMPEG = '';
try {
    FFMPEG = execSync('which ffmpeg', { timeout: 3000 }).toString().trim();
} catch {
    FFMPEG = '';
}

module.exports.config = {
    name: 'music',
    version: '6.0',
    permission: 0,
    category: 'Media',
    cooldowns: 10,
    prefix: true,
    description: 'Download YouTube audio (M4A). Usage: .music <song name or URL>'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid = msg.key.remoteJid;

    if (!args.length) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Usage: .music <song name or URL>  █\n${BOX}`
        }, { quoted: msg });
    }

    let ytUrl = args[0];
    let title = args.join(' ');

    // Naam se search (npm yt-search package)
    if (!ytUrl.match(/youtu/)) {
        try {
            const r = await yts(args.join(' '));
            const v = r.videos[0];
            if (!v) throw new Error('No results found');
            ytUrl  = v.url;
            title  = v.title;
        } catch (e) {
            return sock.sendMessage(jid, {
                text: `${BORDER}\n\n${BOX}\n█  ❌ Song not found: ${e.message}  █\n${BOX}`
            }, { quoted: msg });
        }
    }

    await fs.ensureDir(CACHE_DIR);
    const stamp   = Date.now();
    const rawPath = path.join(CACHE_DIR, `music_raw_${stamp}.m4a`);

    try {
        // ── Title info se (fast) ──
        let finalTitle = title;
        try {
            const info = await ytApi.fetchInfo(ytUrl);
            if (info.title) finalTitle = info.title;
        } catch {} // info fail ho to search-wala title use hoga

        // ── STREAMING audio download (RAM-safe) ──
        await ytApi.downloadAudioToFile(ytUrl, rawPath);

        // ffmpeg ho to universal MP3 re-encode, warna M4A direct (WhatsApp chalata hai)
        let sendPath = rawPath;
        let mimetype = 'audio/mp4';
        let fileName = `${finalTitle}.m4a`;

        if (FFMPEG && fs.existsSync(FFMPEG)) {
            const mp3Path = path.join(CACHE_DIR, `music_enc_${stamp}.mp3`);
            try {
                await new Promise((resolve, reject) => {
                    execFile(FFMPEG, [
                        '-y', '-i', rawPath,
                        '-vn', '-acodec', 'libmp3lame', '-q:a', '2', '-ar', '44100',
                        mp3Path
                    ], { timeout: 120000 }, (err) => {
                        if (err) reject(err); else resolve();
                    });
                });
                await fs.unlink(rawPath);
                sendPath = mp3Path;
                mimetype = 'audio/mpeg';
                fileName = `${finalTitle}.mp3`;
            } catch {
                // encode fail → M4A hi bhejo
                sendPath = rawPath;
            }
        }

        // Title pehle, phir audio (WhatsApp audio pe caption support nahi)
        await sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  🎵 *${finalTitle}*  █\n${BOX}`
        }, { quoted: msg });

        await sock.sendMessage(jid, {
            audio: { url: sendPath },
            mimetype,
            ptt: false,
            fileName: fileName.replace(/[\\/:*?"<>|]/g, '')
        });

        try { await fs.unlink(sendPath); } catch {}

    } catch (e) {
        try { if (fs.existsSync(rawPath)) await fs.unlink(rawPath); } catch {}
        console.log('[Music error]', e.message);
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Download failed: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
