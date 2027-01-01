module.exports = function({ sock, models }) {
    const Users      = require('./controllers/users.js')({ models, sock });
    const Threads    = require('./controllers/threads.js')({ models, sock });
    const Currencies = require('./controllers/currencies.js')({ models });
    const logger     = require('../utility/logs.js');
    const fs         = require('fs-extra');
    const path       = require('path');
    const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

    const handleCommand        = require('./handle/handleCommand.js')({ sock, Users, Threads, Currencies, models });
    const handleReply          = require('./handle/handleReply.js')({ sock, Users, Threads, Currencies, models });
    const handleReaction       = require('./handle/handleReaction.js')({ sock, Users, Threads, Currencies, models });
    const handleEvent          = require('./handle/handleEvent.js')({ sock, Users, Threads, Currencies, models });
    const handleCreateDatabase = require('./handle/handleCreateDatabase.js')({ sock, Threads, Users, Currencies, models });

    const { jidNorm, isGroup } = require('../utility/utils.js');

    // ── settings.json reader ────────────────────────────────────────────────
    function getSettings() {
        try {
            return JSON.parse(fs.readFileSync(path.join(process.cwd(), 'settings.json'), 'utf-8'));
        } catch { return {}; }
    }

    // ── Load command image from media/ folder ───────────────────────────────
    function getCommandImage() {
        try {
            const s = getSettings();
            if (!s.commandImage) return null;
            const p = path.join(process.cwd(), 'media', s.commandImage);
            return fs.existsSync(p) ? fs.readFileSync(p) : null;
        } catch { return null; }
    }

    // ── Build newsletter channel contextInfo ────────────────────────────────
    function getChannelCtx() {
        try {
            const s = getSettings();
            if (!s.channelId) return null;
            return {
                contextInfo: {
                    forwardingScore: 1,
                    isForwarded: true,
                    forwardedNewsletterMessageInfo: {
                        newsletterJid: s.channelId,
                        newsletterName: s.channelName || 'DeadlyDev MD Bot',
                        serverMessageId: -1
                    }
                }
            };
        } catch { return null; }
    }

    // ── Patch sock.sendMessage ──────────────────────────────────────────────
    // Adds: channel newsletter context + bot.jpg image to every text reply
    const _origSend = sock.sendMessage.bind(sock);
    sock.sendMessage = async function(jid, content, options) {
        try {
            if (jid && jid.endsWith('@lid')) {
                const pn = await sock.signalRepository?.lidMapping?.getPNForLID(jid).catch(() => null);
                if (pn) jid = pn.includes('@') ? pn : pn + '@s.whatsapp.net';
            }
            // bypassPatch: skip image wrapping and channel context (used by AI events)
            if (content?.bypassPatch) {
                const { bypassPatch: _, ...clean } = content;
                return _origSend(jid, clean, options);
            }
            if (!jid || jid.endsWith('@newsletter') || content?.react || content?.delete) {
                return _origSend(jid, content, options);
            }
            const channelCtx = null;
            const imgBuf     = null;
            if (channelCtx) content = { ...channelCtx, ...content };
            // Wrap plain text as image + caption
            if (imgBuf && content.text && !content.image && !content.video && !content.audio && !content.sticker && !content.document) {
                const { text, ...rest } = content;
                content = { ...rest, image: imgBuf, caption: text };
            }
        } catch {}
        try { return await _origSend(jid, content, options); }
        catch (e) {
            logger(`send fail jid=${jid} err=${e.message} stack=${(e.stack||'').split('\n')[1]||''}`, 'error');
            const plain = content.caption || content.text;
            if (plain) {
                try { return await _origSend(jid, { text: plain }); }
                catch (e2) { logger(`plain send fail jid=${jid} err=${e2.message}`, 'error'); throw e2; }
            }
            throw e;
        }
    };

    // ── Get first admin JID of this bot ─────────────────────────────────────
    function getAdminJid() {
        try {
            const botID   = sock.user?.id ? jidNorm(sock.user.id) : '';
            const bots    = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'bots.json'), 'utf-8'));
            const botData = bots.find(b => b.uid === botID);
            const admins  = botData?.admins || [];
            if (!admins.length) return null;
            const a = admins[0];
            return a.includes('@') ? a : a + '@s.whatsapp.net';
        } catch { return null; }
    }

    // ── Anti-delete: in-memory message store ───────────────────────────────
    const msgStore  = new Map();
    const MEDIA_TMP = path.join(process.cwd(), 'botdata', 'tmp');
    fs.ensureDirSync(MEDIA_TMP);

    // Cleanup tmp files older than 2 hours, every 30 min
    setInterval(() => {
        try {
            for (const f of fs.readdirSync(MEDIA_TMP)) {
                const fp = path.join(MEDIA_TMP, f);
                try { if (Date.now() - fs.statSync(fp).mtimeMs > 7200000) fs.removeSync(fp); } catch {}
            }
        } catch {}
    }, 30 * 60 * 1000);

    async function storeMsg(msg) {
        try {
            const id = msg.key?.id;
            if (!id) return;
            const m = msg.message;
            if (!m) return;
            let content = '', mediaType = '', mediaPath = '';

            if (m.conversation)                   content = m.conversation;
            else if (m.extendedTextMessage?.text)  content = m.extendedTextMessage.text;
            else if (m.imageMessage) {
                mediaType = 'image'; content = m.imageMessage.caption || '';
                try {
                    const s = await downloadContentFromMessage(m.imageMessage, 'image');
                    let b = Buffer.alloc(0); for await (const c of s) b = Buffer.concat([b, c]);
                    mediaPath = path.join(MEDIA_TMP, `${id}.jpg`); fs.writeFileSync(mediaPath, b);
                } catch {}
            } else if (m.videoMessage) {
                mediaType = 'video'; content = m.videoMessage.caption || '';
                try {
                    const s = await downloadContentFromMessage(m.videoMessage, 'video');
                    let b = Buffer.alloc(0); for await (const c of s) b = Buffer.concat([b, c]);
                    mediaPath = path.join(MEDIA_TMP, `${id}.mp4`); fs.writeFileSync(mediaPath, b);
                } catch {}
            } else if (m.audioMessage) {
                mediaType = 'audio';
                try {
                    const s = await downloadContentFromMessage(m.audioMessage, 'audio');
                    let b = Buffer.alloc(0); for await (const c of s) b = Buffer.concat([b, c]);
                    mediaPath = path.join(MEDIA_TMP, `${id}.mp3`); fs.writeFileSync(mediaPath, b);
                } catch {}
            } else if (m.stickerMessage) {
                mediaType = 'sticker';
                try {
                    const s = await downloadContentFromMessage(m.stickerMessage, 'sticker');
                    let b = Buffer.alloc(0); for await (const c of s) b = Buffer.concat([b, c]);
                    mediaPath = path.join(MEDIA_TMP, `${id}.webp`); fs.writeFileSync(mediaPath, b);
                } catch {}
            }

            msgStore.set(id, {
                content, mediaType, mediaPath,
                sender: msg.key.participant || msg.key.remoteJid,
                jid:    msg.key.remoteJid,
                ts:     Date.now()
            });
            // Auto-expire after 5 minutes
            setTimeout(() => {
                const e = msgStore.get(id);
                if (e?.mediaPath) try { fs.removeSync(e.mediaPath); } catch {}
                msgStore.delete(id);
            }, 300000);
        } catch {}
    }

    async function handleDeleted(msg) {
        try {
            const proto = msg.message?.protocolMessage;
            if (!proto || proto.type !== 0) return;
            const delId = proto.key?.id;
            if (!delId) return;
            const original = msgStore.get(delId);
            if (!original) return;
            const adminJid = getAdminJid();
            if (!adminJid) return;
            const deleter = msg.key.participant || msg.key.remoteJid;
            if (jidNorm(deleter) === jidNorm(sock.user?.id || '')) return;

            // Extract plain phone numbers (strip @s.whatsapp.net / @lid / :device suffix)
            const deleterPhone = deleter.split('@')[0].split(':')[0];
            const senderPhone  = (original.sender || '').split('@')[0].split(':')[0];

            const time = new Date().toLocaleString('en-PK', {
                timeZone: 'Asia/Karachi', hour12: true,
                hour: '2-digit', minute: '2-digit',
                day: '2-digit', month: '2-digit', year: 'numeric'
            });

            // Get group name if applicable
            let chatLabel = 'Private Chat';
            if (isGroup(original.jid)) {
                try {
                    const meta = await sock.groupMetadata(original.jid);
                    chatLabel = meta.subject || 'Group';
                } catch { chatLabel = 'Group'; }
            }

            let text = `🗑️ *DELETED MESSAGE CAUGHT!*\n\n` +
                `👤 *Deleted by:* +${deleterPhone}\n` +
                `📱 *Sender:* +${senderPhone}\n` +
                `🕒 *Time:* ${time}\n` +
                `💬 *Chat:* ${chatLabel}`;
            if (original.content) text += `\n\n📝 *Message:*\n${original.content}`;

            await _origSend(adminJid, { text });

            if (original.mediaType && original.mediaPath && fs.existsSync(original.mediaPath)) {
                const buf     = fs.readFileSync(original.mediaPath);
                const caption = `🗑️ Deleted ${original.mediaType} from +${senderPhone}`;
                if (original.mediaType === 'image')   await _origSend(adminJid, { image:  buf, caption });
                if (original.mediaType === 'video')   await _origSend(adminJid, { video:  buf, caption });
                if (original.mediaType === 'audio')   await _origSend(adminJid, { audio:  buf, mimetype: 'audio/mpeg' });
                if (original.mediaType === 'sticker') await _origSend(adminJid, { sticker: buf });
                try { fs.removeSync(original.mediaPath); } catch {}
            }
            msgStore.delete(delId);
        } catch (err) {
            logger(`Antidelete error: ${err.message}`, 'error');
        }
    }

    // ── Load initial DB data ────────────────────────────────────────────────
    (async () => {
        try {
            const botID  = sock.user?.id ? jidNorm(sock.user.id) : '';
            const [threads, users] = await Promise.all([
                Threads.getAll(),
                Users.getAll(['userID', 'name', 'data'])
            ]);
            threads.forEach(data => {
                const tid = String(data.threadID);
                if (!global.data.allThreadID.has(botID)) global.data.allThreadID.set(botID, []);
                global.data.allThreadID.get(botID).push(tid);
                global.data.threadData.set(tid, data.data || {});
                global.data.threadInfo.set(tid, data.threadInfo || {});
                if (data.data?.banned) global.data.threadBanned.set(tid, { reason: data.data.reason || '', dateAdded: data.data.dateAdded || '' });
            });
            users.forEach(u => {
                const uid = String(u.userID);
                if (!global.data.allUserID.includes(uid)) global.data.allUserID.push(uid);
                if (u.name)         global.data.userName.set(uid, u.name);
                if (u.data?.banned) global.data.userBanned.set(uid, { reason: u.data.reason || '', dateAdded: u.data.dateAdded || '' });
            });
        } catch (err) {
            logger(`Failed to load environment: ${err.message}`, 'error');
        }
    })();

    // ── 30+ Auto-reaction emojis ────────────────────────────────────────────
    const AUTO_REACTIONS = [
        '❤️','🔥','👍','😂','🎉','💯','🥰','😎','🤩','💪',
        '🌟','✨','😍','🙌','👏','🤣','😆','💥','🚀','🎯',
        '😊','🤗','💫','🥳','🎊','😏','👌','🤙','💎','⚡',
        '🌈','🦋','🍀','🏆','🎸','🔑','👑','🌙','⭐','🎭'
    ];

    function getAutoReact() {
        return AUTO_REACTIONS[Math.floor(Math.random() * AUTO_REACTIONS.length)];
    }

    // Check if auto-react is enabled for this bot (default: true)
    function isAutoReactEnabled() {
        try {
            const botID   = sock.user?.id ? jidNorm(sock.user.id) : '';
            const bots    = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'bots.json'), 'utf-8'));
            const botData = bots.find(b => b.uid === botID);
            return false; // auto-react off
        } catch { return true; }
    }

    // ── Antilink detection ──────────────────────────────────────────────────
    const antilinkDetect = require('../raza/commands/antilink.js').detect;

    function getBotAdmins() {
        try {
            const botID_   = sock.user?.id ? jidNorm(sock.user.id) : '';
            const bots_    = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'bots.json'), 'utf-8'));
            const botData_ = bots_.find(b => b.uid === botID_);
            return botData_?.admins || [];
        } catch { return []; }
    }

    // ── Socket event listeners ──────────────────────────────────────────────
    // MEMORY LEAK FIX: ye Set kabhi clear nahi hota tha — din bhar ke messages
    // ID's accumulate karke RAM kha jaate the (OOM crash ka source). Ab
    // max 10k IDs, FIFO purge.
    const _seenMsg = new Set();
    const SEEN_CAP = 10000;
    const _seenOrder = [];
    function markSeen(id) {
        if (_seenMsg.has(id)) return false;
        _seenMsg.add(id);
        _seenOrder.push(id);
        if (_seenOrder.length > SEEN_CAP) {
            const old = _seenOrder.splice(0, _seenOrder.length - SEEN_CAP);
            for (const o of old) _seenMsg.delete(o);
        }
        return true;
    }
    sock.ev.on('messages.upsert', ({ messages, type }) => {
        logger(`upsert type=${type} count=${messages.length}`, 'system');
        for (const msg of messages) {
            logger(`rawmsg keys=${Object.keys(msg.message||{}).join(',')} jid=${msg.key.remoteJid} fromMe=${msg.key.fromMe}`, 'system');
            if (!msg.message) continue;
            if (msg.key?.id) { if (!markSeen(msg.key.id)) continue; }

            // Anti-delete: store messages and watch for revocations
            // MEMORY FIX: sirf DUSRO ke messages store karo — bot ki apni
            // bheji media RAM me buffer hoti thi, aur bot ka apna prompt-
            // delete bhi "DELETED MESSAGE CAUGHT" ban ke admin ko jata tha.
            if (!msg.key.fromMe) {
                storeMsg(msg).catch(() => {});
                handleDeleted(msg).catch(() => {});
            }

            // IMPORTANT: Do NOT skip fromMe messages.
            // When the bot number is the same as the owner's number (multi-device),
            // the owner's messages will have fromMe=true. We must process them.
            // Bot's own REPLY messages never start with the command prefix so no loop risk.

            // Auto-react to every incoming message
            if (isAutoReactEnabled()) {
                _origSend(msg.key.remoteJid, {
                    react: { text: getAutoReact(), key: msg.key }
                }).catch(() => {});
            }

            // ── Antilink: runs on every group message before commands
            if (msg.key.remoteJid?.endsWith('@g.us')) {
                const botID_ = sock.user?.id ? jidNorm(sock.user.id) : '';
                antilinkDetect({
                    sock,
                    msg,
                    botAdmins: getBotAdmins(),
                    botID: botID_
                }).catch(() => {});
            }

            logger(`msg from=${msg.key.remoteJid} participant=${msg.key.participant||''} fromMe=${msg.key.fromMe} body=${(msg.message.conversation||msg.message.extendedTextMessage?.text||'').slice(0,40)}`, 'system');
            handleCommand({ msg }).catch(e => logger(`handleCommand err ${e.message}`, 'error'));
            handleReply({ msg }).catch(() => {});
            handleCreateDatabase({ msg }).catch(() => {});
            handleEvent({ msg }).catch(() => {});
        }
    });

    sock.ev.on('group-participants.update', (event) => {
        handleEvent({ event }).catch(() => {});
    });

    sock.ev.on('messages.upsert', ({ messages }) => {
        for (const msg of messages) {
            if (!msg.message?.reactionMessage) continue;
            handleReaction({ msg }).catch(() => {});
        }
    });
};
