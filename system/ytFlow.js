/**
 * ytFlow — YouTube format-selection flow
 * -------------------------------------
 * User flow:
 *   1. User .video <name/URL> bhejta hai (ya group me seedha YT URL)
 *   2. Bot info fetch karke FORMAT PROMPT bhejta hai (sizes ke sath)
 *   3. User number/quality reply karta hai
 *   4. Prompt message UNSAND (delete) ho jata hai
 *   5. Video/audio download ho ke aa jati hai
 *
 * State: pendingFormats Map — key = botid_chatJid_senderJid
 * Event (raza/events/ytformat.js) har non-command message pe check karta hai.
 */

const path      = require('path');
const fs        = require('fs-extra');
const ytApi     = require('./ytApi.js');

const CACHE_DIR   = path.join(process.cwd(), 'cache');
const PENDING_TTL = 3 * 60 * 1000; // 3 min baad auto-expire

// key → { url, title, duration, formats, promptKey, chatJid, senderJid, ts }
const pendingFormats = new Map();

function pendingKey(botid, chatJid, senderJid) {
    return `${botid}_${chatJid}_${senderJid}`;
}

function setPending(botid, chatJid, senderJid, data) {
    // Purani request overwrite (ek user ki ek hi active request)
    pendingFormats.set(pendingKey(botid, chatJid, senderJid), { ...data, chatJid, senderJid, ts: Date.now() });
}

function getPending(botid, chatJid, senderJid) {
    const key = pendingKey(botid, chatJid, senderJid);
    const entry = pendingFormats.get(key);
    if (!entry) return null;
    if (Date.now() - entry.ts > PENDING_TTL) {
        pendingFormats.delete(key);
        return null;
    }
    return entry;
}

function clearPending(botid, chatJid, senderJid) {
    pendingFormats.delete(pendingKey(botid, chatJid, senderJid));
}

// ── Format list helpers ────────────────────────────────────────────────────

/** Info formats se prompt ke liye entries banata hai (video + audio) */
function buildChoices(formats) {
    const videos = ytApi.VIDEO_QUALITIES
        .map(q => formats.find(f => String(f.quality) === q))
        .filter(Boolean)
        .map(f => ({ type: 'video', quality: String(f.quality), label: `${f.quality}p`, bytes: f.bytes || 0 }));

    const audio = formats.find(f => f.quality === 'audio' || f.kind === 'audio-only');
    if (audio) {
        videos.push({ type: 'audio', quality: 'audio', label: '🎵 Audio (M4A)', bytes: audio.bytes || 0 });
    }
    return videos;
}

/** Prompt text banata hai */
function buildPromptText(title, duration, choices) {
    const dur = duration ? formatDuration(duration) : '';
    let text = `🎬 *${title || 'YouTube Video'}*\n`;
    if (dur) text += `⏱ ${dur}\n`;
    text += `\n📹 *Quality chunein — is message ka REPLY karke number bhejein:*\n\n`;

    choices.forEach((c, i) => {
        const num = String(i + 1);
        const size = c.bytes ? ` — ${ytApi.fmtSize(c.bytes)}` : '';
        // 80MB+ video choices ko mark karo (auto downgrade hoga)
        if (c.type === 'video' && c.bytes > ytApi.MAX_VIDEO_BYTES) {
            text += `${keycap(num)} ${c.label}${size} ⚠️\n`;
        } else {
            text += `${keycap(num)} ${c.label}${size}\n`;
        }
    });

    text += `\n❌ Cancel: *0*\n⏳ _3 minute me jawab na mile to cancel_`;
    return text;
}

function keycap(n) {
    const map = { '1': '1️⃣', '2': '2️⃣', '3': '3️⃣', '4': '4️⃣', '5': '5️⃣', '6': '6️⃣', '7': '7️⃣', '8': '8️⃣', '9': '9️⃣', '0': '0️⃣' };
    return map[n] || n;
}

function formatDuration(sec) {
    if (!sec || sec <= 0) return '';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * User ke reply body se choice parse karo.
 * Return: { choice } | { cancel: true } | null (invalid — ignore)
 */
function parseChoice(body, choices) {
    const t = String(body || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!t) return null;

    // Cancel
    if (t === '0' || t === 'cancel' || t === 'c') return { cancel: true };

    // Number (1..N)
    if (/^\d+$/.test(t)) {
        const n = parseInt(t, 10);
        if (n >= 1 && n <= choices.length) return { choice: choices[n - 1] };
        // List se bahar ka number — shayad quality hai ("720", "480")
        // niche quality-match me check hoga, yahan fall through
    }

    // Quality text: "720", "720p", "480p"
    const qm = t.match(/^(\d{3,4})p?$/);
    if (qm) {
        const q = qm[1];
        const found = choices.find(c => c.type === 'video' && c.quality === q);
        if (found) return { choice: found };
        return null;
    }
    if (t === 'best') {
        const best = choices.find(c => c.type === 'video');
        if (best) return { choice: best };
    }

    // Audio
    if (['audio', 'mp3', 'm4a', 'song', 'music', 'audio'].includes(t)) {
        const aud = choices.find(c => c.type === 'audio');
        if (aud) return { choice: aud };
    }

    return null;
}

// ── Bot message delete (unsand) ────────────────────────────────────────────

async function deletePrompt(sock, chatJid, promptKey) {
    if (!promptKey) return;
    try {
        await sock.sendMessage(chatJid, { delete: promptKey });
    } catch {}
}

// ── Main: format prompt bhejo ──────────────────────────────────────────────

/**
 * Info fetch + format prompt send + pending state save.
 * Return: { ok, error } — event baad me sambhalega.
 */
async function askFormat(sock, chatJid, botid, senderJid, url, { title = null } = {}) {
    let info;
    try {
        info = await ytApi.fetchInfo(url);
    } catch (e) {
        throw new Error(`Info nahi mil saki: ${e.message}`);
    }

    const choices = buildChoices(info.formats);
    if (!choices.length) throw new Error('Is video ka koi format nahi mila');

    const text = buildPromptText(info.title || title, info.duration, choices);
    const sent = await sock.sendMessage(chatJid, { text });

    setPending(botid, chatJid, senderJid, {
        url: info.formats[0]?.url || url, // download URL banane ke liye original yt url use hota hai
        ytUrl: url,
        title: info.title || title,
        duration: info.duration,
        choices,
        promptKey: sent?.key ? { remoteJid: sent.key.remoteJid || chatJid, fromMe: true, id: sent.key.id } : null
    });

    return { ok: true };
}

// ── Main: choice process karo (event se call hota hai) ─────────────────────

const BORDER = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX    = '█▬▬▬▬▬▬▬▬▬▬▬▬█';

async function processChoice(sock, entry, parsed, replyMsg) {
    const chatJid = entry.chatJid;

    // 1) Prompt message UNSAND karo
    await deletePrompt(sock, chatJid, entry.promptKey);

    if (parsed.cancel) {
        return sock.sendMessage(chatJid, { text: '❌ Download cancel ho gaya.' }, { quoted: replyMsg });
    }

    const choice = parsed.choice;

    // 2) User ke reply pe ⏬ reaction (acknowledge)
    try {
        await sock.sendMessage(chatJid, { react: { text: '⏬', key: replyMsg.key } });
    } catch {}

    await fs.ensureDir(CACHE_DIR);

    try {
        if (choice.type === 'audio') {
            // ── AUDIO (M4A) ──
            const filePath = path.join(CACHE_DIR, `ytaudio_${Date.now()}.m4a`);
            await ytApi.downloadAudioToFile(entry.ytUrl, filePath);

            await sock.sendMessage(chatJid, { text: `${BORDER}\n\n${BOX}\n█  🎵 *${entry.title}*  █\n${BOX}` }, { quoted: replyMsg });
            await sock.sendMessage(chatJid, {
                audio: { url: filePath },
                mimetype: 'audio/mp4',
                ptt: false,
                fileName: `${(entry.title || 'audio').replace(/[\\/:*?"<>|]/g, '')}.m4a`
            });
            try { await fs.unlink(filePath); } catch {}
        } else {
            // ── VIDEO ──
            const filePath = path.join(CACHE_DIR, `ytvideo_${Date.now()}.mp4`);
            const sizeHint = choice.bytes || null;
            const { quality } = await ytApi.downloadVideoToFile(entry.ytUrl, choice.quality, filePath, { knownBytes: sizeHint });
            const size = (await fs.stat(filePath)).size;
            const qLabel = quality + 'p';
            const sizeTxt = ytApi.fmtSize(size);
            const note = (sizeHint && sizeHint > ytApi.MAX_VIDEO_BYTES) ? `\n█  ⚠️ Chhoti quality bheji (limit)  █` : '';

            if (size > 60 * 1024 * 1024) {
                // WhatsApp video preview limit — document ke tor pe
                await sock.sendMessage(chatJid, {
                    document: { url: filePath },
                    fileName: `${(entry.title || 'video').replace(/[\\/:*?"<>|]/g, '')}.mp4`,
                    mimetype: 'video/mp4',
                    caption: `${BORDER}\n\n${BOX}\n█  🎬 ${entry.title}  █\n█  📹 ${qLabel}  ${sizeTxt ? '| ' + sizeTxt : ''}  █${note}\n${BOX}`
                }, { quoted: replyMsg });
            } else {
                await sock.sendMessage(chatJid, {
                    video: { url: filePath },
                    mimetype: 'video/mp4',
                    caption: `${BORDER}\n\n${BOX}\n█  🎬 ${entry.title}  █\n█  📹 ${qLabel}  ${sizeTxt ? '| ' + sizeTxt : ''}  █${note}\n${BOX}`
                }, { quoted: replyMsg });
            }
            try { await fs.unlink(filePath); } catch {}
        }
    } catch (e) {
        console.log('[YTFlow error]', e.message);
        return sock.sendMessage(chatJid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ Download failed: ${e.message}  █\n${BOX}`
        }, { quoted: replyMsg });
    }
}

module.exports = {
    askFormat,
    processChoice,
    parseChoice,
    getPending,
    clearPending,
    buildChoices,
    buildPromptText,
    formatDuration
};
