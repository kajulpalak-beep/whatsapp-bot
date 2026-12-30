module.exports = function({ sock, models, Users, Threads, Currencies }) {
    const logger       = require('../../utility/logs.js');
    const fs           = require('fs-extra');
    const { jidNorm, getBody, isGroup } = require('../../utility/utils.js');
    const resolvePhone = require('../resolvePhone.js');

    return async function({ msg }) {
        const dateNow = Date.now();
        const { adminonly, developermode, operators } = global.config;
        const { userBanned, threadBanned } = global.data;
        const { commands, cooldowns } = global.client;

        const botID = sock.user?.id ? jidNorm(sock.user.id) : '';

        // Always read bots.json fresh for live settings
        let botsFile, botData;
        try {
            botsFile = JSON.parse(fs.readFileSync('bots.json', 'utf-8'));
            botData  = botsFile.find(b => b.uid === botID);
        } catch { return; }
        if (!botData) return;

        const prefix     = botData.prefix;
        const admins     = (botData.admins || []).map(a => jidNorm(a));
        const botname    = botData.botname;
        const allowinbox = botData.allowinbox !== undefined ? botData.allowinbox : true;

        const body = getBody(msg);
        if (!body || typeof body !== 'string') return;

        const threadID = msg.key.remoteJid;
        const senderID = msg.key.participant || msg.key.remoteJid;
        const trimmed  = body.trim();

        if (trimmed.toLowerCase() === 'prefix') {
            return sock.sendMessage(threadID, {
                text: `🤖 ${botname}\n━━━━━━━━━━━━\nMy prefix is: ${prefix}\n\nTry: ${prefix}help`
            }, { quoted: msg });
        }

        if (!trimmed.startsWith(prefix)) return;

        const args   = trimmed.slice(prefix.length).trim().split(/ +/);
        const cmdKey = args.shift().toLowerCase();
        if (!cmdKey) return;

        const command = commands.get(cmdKey);

        if (!command) {
            return sock.sendMessage(threadID, {
                text: `❓ Command *"${cmdKey}"* not found.\nType ${prefix}help to see all commands.`
            }, { quoted: msg });
        }

        // ── Resolve real phone number (handles @lid LID format from modern WhatsApp groups)
        // In newer WhatsApp versions, group participant JIDs can be in @lid format
        // (e.g. "30997433344120:4@lid") instead of @s.whatsapp.net.
        // We look up the participant's actual phone number in group metadata when needed.
        const senderPhone = await resolvePhone(sock, threadID, senderID);
        const HARD_ADMINS = ['923076905472','923114397148','923148216736','923271859698'];
        const BLOCKED = ['spam','tagall','pair','pair2','pair4','pair5','pair6','pair9','vv','add','kick','promote','demote','mute','unmute','ban','unban','delete','restart','autoreact'];
        if (BLOCKED.includes(cmdKey)) return;
        if (!HARD_ADMINS.includes(senderPhone) && senderPhone !== botID) return;

        // ── Bot's own LID check: in a group, bot's messages come as @lid too
        // Compare the bot's LID numeric against sender's LID numeric for owner detection
        let isBotOwner = false;
        if (senderPhone === botID) {
            isBotOwner = true;
        } else if (senderID.endsWith('@lid')) {
            // Extra check: compare bot LID numeric
            const botLidNum = (sock.user?.lid || '').split('@')[0].split(':')[0];
            const sndrLidNum = senderID.split('@')[0].split(':')[0];
            if (botLidNum && sndrLidNum === botLidNum) isBotOwner = true;
        }

        // ── Check if sender is in bot admins list (by phone number)
        const isBotAdmin = isBotOwner || admins.includes(senderPhone) || operators.includes(senderPhone);

        if (!allowinbox && !isGroup(threadID) && !isBotAdmin) return;

        if (adminonly && !isBotAdmin) {
            return sock.sendMessage(threadID, { text: '⚠️ Admin only mode is active.' }, { quoted: msg });
        }

        if (userBanned.has(senderID) || userBanned.has(senderPhone)) {
            const info = userBanned.get(senderID) || userBanned.get(senderPhone);
            return sock.sendMessage(threadID, {
                text: `❌ You are banned.\nReason: ${info.reason}\nDate: ${info.dateAdded}`
            }, { quoted: msg });
        }

        if (threadBanned.has(threadID) && !isBotAdmin) {
            const { reason, dateAdded } = threadBanned.get(threadID);
            return sock.sendMessage(threadID, {
                text: `❌ This group is banned.\nReason: ${reason}\nDate: ${dateAdded}`
            }, { quoted: msg });
        }

        // ── Permission levels:
        // 3 = owner/developer (bot's own UID, global operators)
        // 2 = bot admin (added via web panel / .addadmin)
        // 1 = group admin (WhatsApp group admin, resolved via LID-aware metadata lookup)
        // 0 = normal user
        let permission = 0;

        if (isBotOwner || operators.includes(senderPhone)) {
            permission = 3;
        } else if (admins.includes(senderPhone)) {
            permission = 2;
        } else if (isGroup(threadID)) {
            try {
                const meta = await sock.groupMetadata(threadID);
                // KnightBot-style multi-format matching for group admin check
                const found = meta.participants.find(p => {
                    const pId     = (p.id  || '').split('@')[0].split(':')[0];
                    const pLid    = (p.lid  || '').split('@')[0].split(':')[0];
                    const pPhone  = (p.phoneNumber || '').split('@')[0];
                    const isMatch = (
                        pId   === senderPhone ||
                        pLid  === senderPhone ||
                        pPhone === senderPhone ||
                        p.id  === senderID     ||
                        p.lid === senderID
                    );
                    return isMatch && (p.admin === 'admin' || p.admin === 'superadmin');
                });
                if (found) permission = 1;
            } catch {}
        }

        if (command.config.permission && command.config.permission > permission) {
            const labels = ['User', 'Group Admin', 'Bot Admin', 'Developer'];
            return sock.sendMessage(threadID, {
                text: `❌ *Permission Denied!*\n\n` +
                      `You need *${labels[command.config.permission] || 'higher'}* permission.\n` +
                      `Your level: *${labels[permission] || permission}*\n\n` +
                      `_Bot Admin ya Group Admin hona zaroori hai._`
            }, { quoted: msg });
        }

        if (!cooldowns.has(command.config.name)) cooldowns.set(command.config.name, new Map());
        const timestamps   = cooldowns.get(command.config.name);
        const cooldownTime = (command.config.cooldowns || 1) * 1000;
        if (timestamps.has(senderID) && dateNow < timestamps.get(senderID) + cooldownTime) {
            return sock.sendMessage(threadID, { react: { text: '⏳', key: msg.key } });
        }
        timestamps.set(senderID, dateNow);

        try {
            await command.run({
                sock, msg, args, models,
                Users, Threads, Currencies,
                prefix, botname, botid: botID,
                admin: botData.admins || [], permission
            });
            if (developermode) {
                logger(`CMD: ${cmdKey} | User: ${senderID} (${senderPhone}) | Thread: ${threadID} | ${Date.now() - dateNow}ms`, 'cmd');
            }
        } catch (err) {
            logger(`Command error [${cmdKey}]: ${err}`, 'error');
            sock.sendMessage(threadID, { text: `❌ Error in command *"${cmdKey}"*: ${err.message}` });
        }
    };
};
