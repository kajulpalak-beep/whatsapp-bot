const axios = require('axios');

if (!global.sanaStatus)  global.sanaStatus  = new Map();
if (!global.sanaHistory) global.sanaHistory = new Map();

const API1_URL = 'https://priyanshuapi.xyz/api/runner/customized-ai';
const API1_KEY = 'apim_lYuDkeZ0yUDKznuz2aAI1YF25_EFijmQVFicqn19ysc';
const API2_URL = 'https://apiabuse-kz4b.vercel.app/api/chat';

const SYSTEM_PROMPT = `Tumhara naam Sana hai. Tum ek friendly aur smart AI ho. Roman Urdu mein baat karo, chhoti aur casual replies do. Creator ka naam Kashif Raza hai. Simple aur natural raho.`;
const MAX_HISTORY   = 15;

function addToHistory(jid, role, content) {
    if (!global.sanaHistory.has(jid)) global.sanaHistory.set(jid, []);
    const hist = global.sanaHistory.get(jid);
    hist.push({ role, content });
    if (hist.length > MAX_HISTORY) hist.splice(0, hist.length - MAX_HISTORY);
}

function getHistory(jid) {
    return global.sanaHistory.get(jid) || [];
}

async function askSana(query, jid) {
    const history = getHistory(jid);
    try {
        const r = await axios.post(API1_URL, {
            prompt: query,
            systemPrompt: SYSTEM_PROMPT,
            messages: history
        }, {
            headers: { Authorization: `Bearer ${API1_KEY}`, 'Content-Type': 'application/json' },
            timeout: 8000
        });
        const reply = r.data?.data?.choices?.[0]?.message?.content || '';
        if (reply.trim()) return reply.trim();
    } catch (e) {
        console.log('[Sana API1]', e.message);
    }
    try {
        const msgs      = history.map(h => `${h.role === 'user' ? 'User' : 'Sana'}: ${h.content}`).join('\n');
        const fullQuery = msgs ? `${msgs}\nUser: ${query}` : query;
        const r = await axios.post(API2_URL, { message: fullQuery, isAdmin: false }, { timeout: 7000 });
        const reply = r.data?.reply || r.data?.message || '';
        if (reply.trim()) return reply.trim();
    } catch (e) {
        console.log('[Sana API2]', e.message);
    }
    return 'Yaar abhi server busy hai, thodi der baad try karo 😅';
}

module.exports.config = {
    name: 'sana',
    version: '2.4',
    type: 'message',
    description: 'Sana AI event with 15-message history. Default: OFF'
};

module.exports.run = async function({ sock, event, botid, prefix }) {
    try {
        const msg    = event?.messages?.[0] || event;
        const jid    = msg?.key?.remoteJid;
        const sender = msg?.key?.participant || msg?.key?.remoteJid || '';

        if (!jid) return;

        const botJid = String(botid) + '@s.whatsapp.net';
        if (sender === botJid || String(sender).includes(String(botid))) return;

        if (!global.sanaStatus.get(jid)) return;

        const body = msg?.message?.conversation ||
                     msg?.message?.extendedTextMessage?.text || '';

        const text = (body || '').trim();
        if (!text) return;

        const botPrefix = prefix || '.';
        if (text.startsWith(botPrefix)) return;

        const lower = text.toLowerCase();
        let query   = null;

        const quotedSenderJid = msg?.message?.extendedTextMessage?.contextInfo?.participant || '';
        if (quotedSenderJid === botJid) {
            query = text;
        }

        if (!query) {
            if (lower === 'sana') {
                query = 'Greeting karo warmly in Sana style Roman Urdu';
            } else if (lower.startsWith('sana ')) {
                query = text.slice(5).trim();
            } else if (lower.startsWith('bot ')) {
                query = text.slice(4).trim();
            } else {
                return;
            }
        }

        if (!query) return;

        addToHistory(jid, 'user', query);
        const reply = await askSana(query, jid);
        addToHistory(jid, 'assistant', reply);

        // bypassPatch: send AI reply as plain text without bot image/channel header
        await sock.sendMessage(jid, { text: reply, bypassPatch: true }, { quoted: msg });

    } catch (e) {
        console.log('[Sana event error]', e.message);
    }
};
