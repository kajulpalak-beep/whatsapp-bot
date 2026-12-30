const axios = require('axios');

if (!global.monaStatus) global.monaStatus = new Map();

const API1_URL = 'https://priyanshuapi.xyz/api/runner/customized-ai';
const API1_KEY = 'apim_lYuDkeZ0yUDKznuz2aAI1YF25_EFijmQVFicqn19ysc';
const API2_URL = 'https://apiabuse-kz4b.vercel.app/api/chat';

const SYSTEM_PROMPT = `Tumhara naam Mona hai. Tum funny aur friendly AI ho. Sirf Roman Urdu + English mix mein baat karo. Short aur natural replies do. User ke mood ke according response do. Emoji kabhi kabhi use karo. Har reply human style mein hona chahiye. Karachi wali casual tone use karo. Creator ka naam Kashif Raza hai.`;

module.exports.config = {
    name: 'mona',
    version: '1.5',
    type: 'message',
    description: 'Mona AI replies to ALL messages when ON. Default: OFF'
};

module.exports.run = async function({ sock, event, botid, prefix }) {
    try {
        const msg    = event?.messages?.[0] || event;
        const jid    = msg?.key?.remoteJid;
        const sender = msg?.key?.participant || msg?.key?.remoteJid || '';

        if (!jid) return;

        const botJid = String(botid) + '@s.whatsapp.net';
        if (sender === botJid || String(sender).includes(String(botid))) return;

        if (!global.monaStatus.get(jid)) return;

        const body = msg?.message?.conversation ||
                     msg?.message?.extendedTextMessage?.text || '';

        const text = (body || '').trim();
        if (!text) return;

        const botPrefix = prefix || '.';
        if (text.startsWith(botPrefix)) return;

        let query = text;
        if (text.toLowerCase() === 'mona') {
            query = 'greet warmly in funny Karachi style Roman Urdu';
        }

        let reply;
        try {
            const r = await axios.post(API1_URL, {
                prompt: query,
                systemPrompt: SYSTEM_PROMPT,
                messages: []
            }, {
                headers: { Authorization: `Bearer ${API1_KEY}`, 'Content-Type': 'application/json' },
                timeout: 8000
            });
            reply = r.data?.data?.choices?.[0]?.message?.content || '';
            if (!reply.trim()) throw new Error('Empty response from API1');
            reply = reply.trim();
        } catch {
            try {
                const r = await axios.post(API2_URL, { message: query, isAdmin: false }, { timeout: 7000 });
                reply = r.data?.reply || r.data?.message || '';
                if (!reply.trim()) throw new Error('Empty response from API2');
                reply = reply.trim();
            } catch {
                reply = 'Yaar abhi busy hoon, thodi der baad try karo 😅';
            }
        }

        // bypassPatch: send AI reply as plain text without bot image/channel header
        await sock.sendMessage(jid, { text: reply, bypassPatch: true }, { quoted: msg });

    } catch (e) {
        console.log('[Mona event error]', e.message);
    }
};
