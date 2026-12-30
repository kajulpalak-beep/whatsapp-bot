const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { execFile, execSync } = require('child_process');
const fs   = require('fs-extra');
const path = require('path');

const CACHE_DIR = path.join(process.cwd(), 'cache');

let FFMPEG = '';
try {
    FFMPEG = execSync('which ffmpeg', { timeout: 3000 }).toString().trim();
} catch {
    FFMPEG = '/nix/store/y7m7h744qpw8hidkkxnhx7wzgv59w287-replit-runtime-path/bin/ffmpeg';
}

module.exports.config = {
    name: 'sticker',
    version: '2.0',
    permission: 0,
    category: 'Fun',
    cooldowns: 3,
    prefix: true,
    description: 'Convert image to sticker. Reply to an image or send with image.'
};

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;

    const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const imgMsg = msg.message?.imageMessage || quoted?.imageMessage;

    if (!imgMsg) {
        return sock.sendMessage(jid, {
            text: '❌ Send an image or reply to an image to create a sticker!'
        }, { quoted: msg });
    }

    if (!FFMPEG || !fs.existsSync(FFMPEG)) {
        return sock.sendMessage(jid, {
            text: '❌ ffmpeg not available on this server.'
        }, { quoted: msg });
    }

    fs.ensureDirSync(CACHE_DIR);
    const stamp   = Date.now();
    const imgPath  = path.join(CACHE_DIR, `sticker_${stamp}.jpg`);
    const webpPath = path.join(CACHE_DIR, `sticker_${stamp}.webp`);

    try {
        const stream = await downloadContentFromMessage(imgMsg, 'image');
        let buf = Buffer.alloc(0);
        for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
        fs.writeFileSync(imgPath, buf);

        // Convert to WebP 512x512 (WhatsApp sticker requirement)
        await new Promise((resolve, reject) => {
            execFile(FFMPEG, [
                '-y', '-i', imgPath,
                '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white@0',
                '-c:v', 'libwebp', '-lossless', '0', '-quality', '80', '-loop', '0',
                webpPath
            ], { timeout: 30000 }, (err) => {
                if (err) reject(err); else resolve();
            });
        });

        if (!fs.existsSync(webpPath)) throw new Error('Sticker conversion failed');

        await sock.sendMessage(jid, { sticker: fs.readFileSync(webpPath) }, { quoted: msg });

        try { fs.unlinkSync(imgPath); }  catch {}
        try { fs.unlinkSync(webpPath); } catch {}

    } catch (err) {
        try { fs.unlinkSync(imgPath); }  catch {}
        try { fs.unlinkSync(webpPath); } catch {}
        return sock.sendMessage(jid, {
            text: `❌ Sticker creation failed: ${err.message}`
        }, { quoted: msg });
    }
};
