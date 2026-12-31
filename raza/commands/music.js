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
        // ── STREAMING download (RAM-safe — bot freeze/OOM fix) ──
        const { title: apiTitle } = await ytApi.getAudioToFile(ytUrl, rawPath);
        if (apiTitle) title = apiTitle;

        // Re-encode with ffmpeg (file → file, dono streams — event loop free)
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
            try { await fs.unlink(rawPath); } catch {}
        } else {
            // No ffmpeg — send raw file
            await fs.rename(rawPath, encPath);
        }

        if (!fs.existsSync(encPath)) throw new Error('Audio encoding failed');

        // Send title first, then audio (caption not supported on audio in WhatsApp)
        await sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  🎵 *${title}*  █\n${BOX}`
        }, { quoted: msg });

        // { url: encPath } — Baileys khud file padhta hai, koi readFileSync nahi
        await sock.sendMessage(jid, {
            audio: { url: encPath },
            mimetype: 'audio/mpeg',
            ptt: false,
            fileName: `${title}.mp3`
        });

        try { await fs.unlink(encPath); } catch {}

    } catch (e) {
        try { if (fs.existsSync(rawPath)) await fs.unlink(rawPath); } catch {}
        try { if (fs.existsSync(encPath)) await fs.unlink(encPath); } catch {}
        console.log('[Music error]', e.message);
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Download failed: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
