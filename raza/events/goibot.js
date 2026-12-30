if (!global.goibotStatus) global.goibotStatus = new Map();

const RANDOM_MESSAGES = [
    "laanat bhi kya cheez hai adress nah bhi likhon mustahiq afraad tak pahonch jati hai🤣",
    "woh jo karorron mein aik hai na! woh mein khud he ho",
    "Kisi ko sachey dil se chaaho to poori kaayenaat is ki shadi kisi aur se krwane mein lag jati hai🥺🥺🥺",
    "Aao dard banttay hain Tum darwazay mein ungli do Phir mil kar cheekhain maartay hain🙈🙈",
    "Tairay jaaane ke baad waqt tham sa gaya tha Baad mein pata chala ke Ghari ka cell khatam hogaya tha🤣🙈",
    "Aisa lagta hai chay din ghar walay sirf yeh sochte rehtay hain ke Itwaar walay din mujh se kya kya kaam karwanay hain🥵🙄😂",
    "Mein naay aaj dua ki Ya Allah mere ghar walon ki pareshaaniya khatam kar phir yaad aaya kahin mein hi nah faut ho jao🤣🤣😂",
    "Shukar hai larkiyan qurbani ka janwar lainay nahi jati warna pink colour ka bakra aur light green colour ki gaaye kahan se aati🤣😂",
    "Khush rehna chahtay hain top pehle dil ki sunen phir dimagh ki Aur is ke baad woh karen Jo aap ki biwi kehti hai🙈🙉🙉😜",
    "Meri ghaltion ko dar guzar kar diya karen Ukhaar to waisay aap mera kuch nahi satke😁",
    "Tum bhi kunware hum bhi kunware Fitte mun tumahray fitte mun hamaray🙈🙈",
    "Or Sunao mere owner se shadi kara do apki🙈",
    "pata nhi kaisy logo ko sacha piyaar mil kata ha mujy to jhootha bhi nhi milta 🥺🥺",
    "Ghr me izaat aa jaty hain bot bot karny 😅😅",
    "hN ji mere na hony waly janu aap ne yaad kara 🙈🙈",
    "mungh phali me dana nhi Ayan ko shor kr jana nhi😅😅😅",
    "Rishty ke lye 1 dabaye shadi k lye 2 dabaye agr aap shadi shuda hai or dosri shadi krna chahty hai to apni pehli bivi ka gala dabayenb🙉🙉🙉🙈😅",
    "Tumahari zulfon mein uljha hwa hai Mohalle ka suljha hwa larka Ayan",
    "Agr tumhara piyaar sacha hota to aaj humara bhi bacha hota🙉😅",
    "tum bas mu banati rehna Ayan ko koi or pata le gi 🤣😅",
    "Haldi 🤲 Lagane Ki Umar Hai Iski 😎 Aur Ladkiyan 👉 Chuna Laga Kar Ja Rahi 😜 Hai",
    "Jalne Ko Aag Kahte Hai 🔥 Buji Ko Rakh Kahte Hai 💨 Aur Jo Aapke Pas Nahi Usse Dimag🧠 Kahte Hai 😜",
    "Moongfali 🥜 Mai Dana 👎 Nahi Trust 👉 Karne Ka Aab Zamana 🌎 Nahi 🤣",
    "Bhai😎 Thoda☝ Break Laga 🙅🤘 Otherwise Do Char💑 Ka Or Breakup💔👫 Ho jayega😂",
    "Apne Dimag 🧠 Ka Password Dena Akkal 👉 Install Karni 😜 Hai",
    "Nasheeli😌 Aankhe👁👁 + Katil💘 Smile😊 Bhai Ka High Attitude😎 Or Desi 🤕Style",
    "Duniya Ka Sabse Muskil Kam Bina Dimag Wale Dosto Ko Jelna 😝🔥",
    "Jo Uske ❤️ Pyaar Samjhe Woh Sabse Bada 🐴 Ghada Hai 😂",
    "Teri Is Smile Par Girls To Kya Boys Bhi Fida Hai 😎😂",
    "To woh aqal hai jo kabhi paida hi nahi hui 😂🍼",
    "Teri baatein sun kar to deewar bhi sar phor le 🧱🤕",
    "Tujhe dekh kar dil kare wapsi ki ticket katwa loon 🎟️😩",
    "Teri aqal Wi-Fi ki tarah hai, signal kabhi bhi ja sakta hai 📶🙈",
    "To khwabon ka nahi, nightmares ka hissa hai 😱🛌",
    "Tera dimaagh offline hai, aur zubaan unlimited 🤐💬",
    "Tera fashion aisa hai ke kapray khud sharminda hon 👕😬",
    "To itna slow hai ke ghonga bhi race jeet jaye 🐌🏁",
    "To woh joke hai jis pe hansi aaye ya afsos, samajh na aaye 😅🤷",
    "Teri baaton se to WhatsApp bhi logout kar de 📲🚫",
    "To woh banda hai jise dekh kar dua ki jaye Allah bachaye 🙏😅"
];

const EMOJI_REPLIES = {
    '😁': "Hass hass ke danT dikhana band kr, toothpaste ka ad lagta tu 😂🪥",
    '😆': "Pagal laugh kr rha jese light ka bill tu bharta ho 😂💡",
    '😅': "Pasina nikal rha ya chori pakri gai? 😅🤣",
    '😂': "Hans hans ke lungi gili kr di be 😂👙",
    '🤣': "Hans hans ke lungi gili kr di be 😂👙",
    '😭': "Rona band kr, warna log samjhein gey mehngaai ka asar hai 🥲💸",
    '😉': "Aankh maarna chor de flirtu, yahan sab tere jese expert hain 😏💃",
    '😘': "Aeeyy hoye kissi na dia 😘, zara repeat to kr k dikha mujhe bhi do 😜",
    '🥰': "Itna pyar mujhe koi ex bhi nhi krta tha 🥰🔥",
    '😍': "Itna pyar mujhe koi ex bhi nhi krta tha 🥰🔥",
    '🥳': "Party warti lag rhi ha, mujhe bhi bula lo na biryani khani ha 😋🎉",
    '🙃': "Seedha muh leke ao, ulta banda sirf TikTok pe acha lagta hai 😝📱",
    '🥺': "Itni masoomiyat! Mujhe toh apne gunah yaad aa gaye 🥺🫶",
    '😑': "Yeh muh dekh k lagta ha roti banai aur jal gai 😂🍞",
    '🤫': "Chup rehna chahty ho ya kiss chhupa rahe ho 😏🫢",
    '😒': "Yeh wala muh bana k mummy se chappal zarur khai ho gi 😒🩴",
    '🙄': "Yeh wala muh bana k mummy se chappal zarur khai ho gi 😒🩴",
    '😡': "Itna gussa? Lagta hai chai mein cheeni kam thi ☕😤",
    '🤬': "Itna gussa? Lagta hai chai mein cheeni kam thi ☕😤",
    '😥': "Udaas na ho meri jaan, warna teri smile ban karwa dun ga 😘🥀",
    '😢': "Udaas na ho meri jaan, warna teri smile ban karwa dun ga 😘🥀",
    '😕': "Confused mat ho, dil de do sab saaf ho jaye ga 🫶😂",
    '👻': "Bhoooot bhi tujhe dekh k darr jaaye 😂👻",
    '😎': "Style maar raha? Tera yeh swag to sabzi mandi mein bhi nhi bikta 😎🧅",
    '🙈': "Sharam ati ha? Ab to screenshot le ke sabko dikhaonga 😹📸",
    '💋': "Itna pyar? Shadi ki date bhi fix kr lo ab 😘💍",
    '👀': "Aankhein phaad k kya dekh raha? Muh pe kuch laga ha kya? 👀😝",
    '👋': "Bye bolne se pehle kiss to do 😘👋",
    '🧸': "Teddy mujhe dedo warna rona aa jaye ga 🧸🥺"
};

module.exports.config = {
    name: 'goibot',
    version: '1.1',
    type: 'message',
    description: 'GoiBot — replies on "bot" alone or specific emojis. Default: ON'
};

module.exports.run = async function({ sock, event, botid }) {
    try {
        const msg    = event?.messages?.[0] || event;
        const jid    = msg?.key?.remoteJid;
        const sender = msg?.key?.participant || msg?.key?.remoteJid || '';

        if (!jid) return;

        const botJid = String(botid) + '@s.whatsapp.net';
        if (sender === botJid || String(sender).includes(String(botid))) return;

        if (global.goibotStatus.get(jid) === false) return;

        const body = msg?.message?.conversation ||
                     msg?.message?.extendedTextMessage?.text || '';

        const text = (body || '').trim();
        if (!text) return;

        if (EMOJI_REPLIES[text]) {
            return sock.sendMessage(jid, { text: EMOJI_REPLIES[text] }, { quoted: msg });
        }

        if (text.toLowerCase() === 'bot') {
            const randomMsg = RANDOM_MESSAGES[Math.floor(Math.random() * RANDOM_MESSAGES.length)];
            return sock.sendMessage(jid, { text: randomMsg }, { quoted: msg });
        }

    } catch {}
};
