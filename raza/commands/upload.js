const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const store = require('../../system/mongoFiles.js');

module.exports.config = {
    name: 'upload',
    version: '1.0',
    permission: 2,
    category: 'files',
    cooldowns: 5,
    prefix: true,
    description: 'Reply to a .sip/.hc/.ziv/.Dark file to save it in the database'
};

// Allowed formats (lowercase)
const ALLOWED = store.CATEGORIES; // ['sip', 'hc', 'ziv', 'dark']

// Message wrappers (ephemeral / view-once / document-with-caption) kholta hai
function unwrap(m) {
    return m?.ephemeralMessage?.message ||
           m?.viewOnceMessage?.message ||
           m?.viewOnceMessageV2?.message ||
           m?.deviceSentMessage?.message ||
           m?.documentWithCaptionMessage?.message ||
           m;
}

function findDocumentMessage(msg) {
    // 1) Khud ki bheji hui file (document ke caption mein .upload likha ho)
    const own = unwrap(msg.message);
    if (own?.documentMessage) return own.documentMessage;

    // 2) Reply ki gayi file
    const quoted = unwrap(msg.message?.extendedTextMessage?.contextInfo?.quotedMessage);
    if (quoted?.documentMessage) return quoted.documentMessage;

    return null;
}

async function downloadDocument(docMsg) {
    const stream = await downloadContentFromMessage(docMsg, 'document');
    let buf = Buffer.alloc(0);
    for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
    return buf;
}

module.exports.run = async function({ sock, msg }) {
    const jid = msg.key.remoteJid;

    const docMsg = findDocumentMessage(msg);

    if (!docMsg) {
        return sock.sendMessage(jid, {
            text:
`❌ *Koi file nahi mili!*

📁 Kisi *.sip / .hc / .ziv / .Dark* file ko *reply* kar ke *.upload* likhein.

Example: file bhejein ➜ uska reply kar ke *.upload* likh kar bhejein ✅`
        }, { quoted: msg });
    }

    const filename = docMsg.fileName || docMsg.title || '';
    const ext = (filename.split('.').pop() || '').toLowerCase();

    if (!ALLOWED.includes(ext)) {
        return sock.sendMessage(jid, {
            text:
`❌ *Ye format allowed nahi!*

✅ Sirf ye formats upload ho sakte hain:
📄 *.sip*  |  *.hc*  |  *.ziv*  |  *.Dark*`
        }, { quoted: msg });
    }

    try {
        const buf = await downloadDocument(docMsg);

        if (!buf.length) throw new Error('File empty hai ya download nahi ho payi');
        if (buf.length > store.MAX_SIZE) {
            return sock.sendMessage(jid, {
                text: `❌ File bohat bari hai (max ${Math.floor(store.MAX_SIZE / (1024 * 1024))} MB).`
            }, { quoted: msg });
        }

        const uploadedBy = msg.key.participant || msg.key.remoteJid || 'unknown';

        const result = await store.saveFile(ext, {
            filename,
            mimetype: docMsg.mimetype,
            dataBase64: buf.toString('base64'),
            size: buf.length,
            uploadedBy
        });

        if (result.duplicate) {
            return sock.sendMessage(jid, {
                text: `⚠️ Ye file (*${filename}*) pehle se *${ext}* folder mein maujood hai!`
            }, { quoted: msg });
        }

        return sock.sendMessage(jid, {
            text:
`✅ *File upload ho gayi!*

📄 File: ${filename}
📁 Folder: ${ext}
📦 Total ${ext} files: ${result.count}`
        }, { quoted: msg });

    } catch (err) {
        store.reset();
        return sock.sendMessage(jid, {
            text: `❌ Upload fail: ${err.message}`
        }, { quoted: msg });
    }
};
