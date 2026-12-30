const axios = require('axios');
const fs    = require('fs-extra');
const path  = require('path');

const BORDER    = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX       = '█▬▬▬▬▬▬▬▬▬▬▬▬█';
const CACHE_DIR = path.join(process.cwd(), 'cache');

module.exports.config = {
    name: 'dp',
    version: '3.0',
    permission: 0,
    category: 'Fun',
    cooldowns: 10,
    prefix: true,
    description: 'Search Pinterest DPs. Usage: .dp girls dpz'
};

module.exports.run = async function({ sock, msg, args }) {
    const jid   = msg.key.remoteJid;
    const query = args.join(' ').trim();

    if (!query) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ℹ️ 𝐔𝐬𝐚𝐠𝐞: .𝐝𝐩 <𝐪𝐮𝐞𝐫𝐲>  █\n${BOX}\n𝐄𝐱𝐚𝐦𝐩𝐥𝐞𝐬:\n.dp girls dpz\n.dp boys dpz\n.dp aesthetic wallpaper\n${BOX}`
        }, { quoted: msg });
    }

    await sock.sendMessage(jid, {
        text: `${BORDER}\n\n${BOX}\n█  🔍 𝐒𝐞𝐚𝐫𝐜𝐡𝐢𝐧𝐠 𝐏𝐢𝐧𝐭𝐞𝐫𝐞𝐬𝐭: ${query}...  █\n${BOX}`
    }, { quoted: msg });

    let results = [];
    try {
        const requests = [
            axios.get(`https://anabot.my.id/api/search/pinterest?query=${encodeURIComponent(query)}&apikey=freeApikey`, { timeout: 20000, headers: { accept: 'application/json' } }),
            axios.get(`https://anabot.my.id/api/search/pinterest?query=${encodeURIComponent(query + ' hd')}&apikey=freeApikey`, { timeout: 20000, headers: { accept: 'application/json' } }),
            axios.get(`https://anabot.my.id/api/search/pinterest?query=${encodeURIComponent(query + ' 2024')}&apikey=freeApikey`, { timeout: 20000, headers: { accept: 'application/json' } }),
        ];
        const responses = await Promise.allSettled(requests);

        const seen = new Set();
        for (const r of responses) {
            if (r.status !== 'fulfilled') continue;
            const raw = r.value.data?.data?.result || r.value.data?.result || [];
            for (const pin of raw) {
                const url = pin.images?.['736x']?.url || pin.images?.['345x']?.url || pin.images?.['236x']?.url || pin.images?.['200x']?.url;
                if (url && !seen.has(url)) { seen.add(url); results.push(pin); }
            }
        }
    } catch (e) {
        console.log('[DP API error]', e.message);
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐀𝐏𝐈 𝐄𝐫𝐫𝐨𝐫: ${e.message}  █\n${BOX}`
        }, { quoted: msg });
    }

    if (!results.length) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐍𝐨 𝐃𝐏𝐬 𝐟𝐨𝐮𝐧𝐝 𝐟𝐨𝐫: ${query}  █\n${BOX}`
        }, { quoted: msg });
    }

    const shuffled = results.sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, Math.min(10, shuffled.length));

    fs.ensureDirSync(CACHE_DIR);
    const filePaths = [];

    for (let i = 0; i < selected.length; i++) {
        const pin = selected[i];
        const imgUrl = pin.images?.['736x']?.url || pin.images?.['345x']?.url || pin.images?.['236x']?.url || pin.images?.['200x']?.url;
        if (!imgUrl) continue;

        const filePath = path.join(CACHE_DIR, `dp_${Date.now()}_${i}.jpg`);
        try {
            const dl = await axios.get(imgUrl, {
                responseType: 'arraybuffer',
                timeout: 12000,
                maxRedirects: 5,
                headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.pinterest.com/' }
            });
            if (dl.data && dl.data.byteLength > 500) {
                fs.writeFileSync(filePath, Buffer.from(dl.data));
                filePaths.push(filePath);
            }
        } catch {}

        await new Promise(r => setTimeout(r, 200));
    }

    if (!filePaths.length) {
        return sock.sendMessage(jid, {
            text: `${BORDER}\n\n${BOX}\n█  ❌ 𝐈𝐦𝐚𝐠𝐞𝐬 𝐝𝐨𝐰𝐧𝐥𝐨𝐚𝐝 𝐟𝐚𝐢𝐥𝐞𝐝. 𝐓𝐫𝐲 𝐚𝐧𝐨𝐭𝐡𝐞𝐫 𝐪𝐮𝐞𝐫𝐲.  █\n${BOX}`
        }, { quoted: msg });
    }

    for (let i = 0; i < filePaths.length; i++) {
        const fp = filePaths[i];
        try {
            await sock.sendMessage(jid, {
                image: fs.readFileSync(fp),
                caption: i === 0 ? `${BORDER}\n\n${BOX}\n█  🖼️ 𝐏𝐢𝐧𝐭𝐞𝐫𝐞𝐬𝐭 𝐃𝐏𝐬: ${query} (${filePaths.length} 𝐫𝐞𝐬𝐮𝐥𝐭𝐬)  █\n${BOX}` : ''
            }, { quoted: i === 0 ? msg : undefined });
            try { fs.unlinkSync(fp); } catch {}
        } catch {}
        if (i < filePaths.length - 1) await new Promise(r => setTimeout(r, 800));
    }
};
