const fs    = require('fs-extra');
const path  = require('path');
const yts   = require('yt-search');
const { execFile, execSync } = require('child_process');
const ytApi = require('../../system/ytApi.js');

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
    name: 'music',
    version: '5.0',
    permission: 0,
    category: 'Media',
    cooldowns: 15,
    prefix: true,
    description: 'Download YouTube audio. Usage: .music <song name or URL>'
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

    fs.ensureDirSync(CACHE_DIR);
    const stamp    = Date.now();
    const rawPath  = path.join(CACHE_DIR, `music_raw_${stamp}.mp3`);
    const encPath  = path.join(CACHE_DIR, `music_enc_${stamp}.mp3`);

    try {
        // ── Mtx API v2 se MP3 ──
        const { buffer, title: apiTitle } = await ytApi.getAudio(ytUrl);
        if (apiTitle) title = apiTitle;

        fs.writeFileSync(rawPath, buffer);

        // Re-encode with ffmpeg (same as convert command — fixes playback issues)
        if (FFMPEG && fs.existsSync(FFMPEG)) {
            await new Promise((resolve, reject) => {
                execFile(FFMPEG, [
                    '-y', '-i', rawPath,
                    '-vn', '-acodec', 'libmp3lame', '-q:a', '2', '-ar', '44100',
                    encPath
                ], { timeout: 120000 }, (err) => {
                    if (err) reject(err); else resolve();
                });
            });
            try { fs.unlinkSync(rawPath); } catch {}
        } else {
            // No ffmpeg — send raw file
            fs.renameSync(rawPath, encPath);
        }

        if (!fs.existsSync(encPath)) throw new Error('Audio encoding failed');

        // Send title first, then audio (caption not supported on audio in WhatsApp)
        await sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  🎵 *${title}*  █\n${BOX}`
        }, { quoted: msg });

        await sock.sendMessage(jid, {
            audio: fs.readFileSync(encPath),
            mimetype: 'audio/mpeg',
            ptt: false,
            fileName: `${title}.mp3`
        });

        try { fs.unlinkSync(encPath); } catch {}

    } catch (e) {
        try { fs.unlinkSync(rawPath); } catch {}
        try { fs.unlinkSync(encPath); } catch {}
        console.log('[Music error]', e.message);
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Download failed: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
