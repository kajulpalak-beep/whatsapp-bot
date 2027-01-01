const fs     = require('fs-extra');
const path   = require('path');
const ttApi  = require('../../system/ttApi.js');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');

module.exports.config = {
    name: 'tiktok',
    version: '2.0',
    permission: 0,
    category: 'Media',
    cooldowns: 10,
    prefix: true,
    description: 'TikTok video/audio/images download. Usage: .tiktok <url> [.audio]'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid = msg.key.remoteJid;

    const raw = args.join(' ').trim();
    if (!raw || !raw.match(/tiktok\.com|vt\.tiktok/i)) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Usage: .tiktok <TikTok link>  █\n█  🎵 Audio: .tiktok <link> audio  █\n${BOX}`
        }, { quoted: msg });
    }

    const url = raw.split(/\s+/)[0];
    const wantAudio = /\baudio\b|\bmp3\b|\bsong\b/i.test(raw.replace(url, ''));
    const who = msg.key.participant || msg.key.remoteJid;

    // React — download start
    try { await sock.sendMessage(jid, { react: { text: '⏬', key: msg.key } }); } catch {}

    try {
        const info = await ttApi.fetchInfo(url);
        const label = info.nickname || info.username || 'TikTok';
        await fs.ensureDir(CACHE_DIR);

        if (wantAudio) {
            // ── AUDIO (MP3) ──
            const fp = path.join(CACHE_DIR, `tt_audio_${Date.now()}.mp3`);
            await ttApi.downloadAudio(url, fp);
            await sock.sendMessage(jid, {
                text: `${BORDER}\n\n${BOX}\n█  🎵 *${label}*  █\n${BOX}`
            }, { quoted: msg });
            await sock.sendMessage(jid, {
                audio: { url: fp },
                mimetype: 'audio/mpeg',
                ptt: false,
                fileName: `${label.replace(/[\\/:*?"<>|]/g, '')}.mp3`
            });
            try { await fs.unlink(fp); } catch {}

        } else if (info.type === 'image' && info.images?.length) {
            // ── SLIDESHOW (images) ──
            const stamp = Date.now();
            const dir = path.join(CACHE_DIR, `tt_imgs_${stamp}`);
            const { paths, info: fresh } = await ttApi.downloadImages(url, dir, 'tt');
            await sock.sendMessage(jid, {
                text: `${BORDER}\n\n${BOX}\n█  🖼 *${label}* — ${paths.length} photos  █\n${BOX}`
            }, { quoted: msg });
            for (const p of paths) {
                await sock.sendMessage(jid, { image: { url: p } }).catch(() => {});
                try { await fs.unlink(p); } catch {}
            }
            try { await fs.rmdir(dir); } catch {}

        } else {
            // ── VIDEO (no-watermark) ──
            const fp = path.join(CACHE_DIR, `tt_video_${Date.now()}.mp4`);
            const { info: vinfo } = await ttApi.downloadVideo(url, fp);
            const cap = `${BORDER}\n\n${BOX}\n█  🎬 ${vinfo.nickname || vinfo.username || label}  █\n█  📱 TikTok • No Watermark  █\n${BOX}`;
            const size = (await fs.stat(fp)).size;
            if (size > 60 * 1024 * 1024) {
                await sock.sendMessage(jid, {
                    document: { url: fp },
                    fileName: 'tiktok.mp4', mimetype: 'video/mp4', caption: cap
                }, { quoted: msg });
            } else {
                await sock.sendMessage(jid, {
                    video: { url: fp }, mimetype: 'video/mp4', caption: cap
                }, { quoted: msg });
            }
            try { await fs.unlink(fp); } catch {}
        }

        // Done react
        try { await sock.sendMessage(jid, { react: { text: '✅', key: msg.key } }); } catch {}

    } catch (e) {
        console.log('[TikTok error]', e.message);
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ TikTok failed: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }
};
