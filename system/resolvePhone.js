/**
 * resolvePhone — Converts any WhatsApp JID format to plain phone number string.
 *
 * Modern WhatsApp uses two JID formats in groups:
 *   @s.whatsapp.net  — classic format  e.g. "923001677853@s.whatsapp.net"
 *   @lid             — linked-device ID e.g. "30997433344120:4@lid"
 *
 * When a sender's participant JID is in @lid format, comparing it directly to a
 * phone number in bots.json admins will ALWAYS fail, causing "permission denied".
 * This function resolves the real phone number from group metadata when needed.
 */
async function resolvePhone(sock, chatJid, senderJid) {
    if (!senderJid) return '';

    // ── Already a phone JID  (923001677853@s.whatsapp.net or 923001677853:5@s.whatsapp.net)
    if (!senderJid.endsWith('@lid')) {
        return senderJid.split('@')[0].split(':')[0].trim();
    }

    // ── LID format — need to look up the participant in group metadata
    const senderLidNum = senderJid.split('@')[0].split(':')[0];

    // First: check if this LID belongs to the bot itself
    try {
        const botLid    = sock.user?.lid || '';
        const botLidNum = botLid.split('@')[0].split(':')[0];
        const botPhone  = (sock.user?.id || '').split('@')[0].split(':')[0];
        if (botLidNum && senderLidNum === botLidNum && botPhone) {
            return botPhone;
        }
    } catch {}

    // Second: resolve via group metadata participant list
    if (chatJid && chatJid.endsWith('@g.us')) {
        try {
            const meta = await sock.groupMetadata(chatJid);
            for (const p of (meta.participants || [])) {
                const pLid    = (p.lid    || '').split('@')[0].split(':')[0];
                const pPhone  = (p.id     || '').split('@')[0].split(':')[0];
                const pPhNum  = (p.phoneNumber || '').split('@')[0].split(':')[0];

                if (
                    pLid === senderLidNum ||
                    p.lid === senderJid
                ) {
                    // Found the participant — return their phone number
                    return pPhone || pPhNum || senderLidNum;
                }
            }
        } catch {}
    }

    // Fallback: return the numeric part of the LID (won't match, but at least won't crash)
    return senderLidNum;
}

module.exports = resolvePhone;
