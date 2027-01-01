console.clear();
const express   = require('express');
const fs        = require('fs-extra');
const path      = require('path');
const chalk     = require('chalk');
const jwt       = require('jsonwebtoken');
const { readdirSync } = require('fs-extra');
const pino      = require('pino');
const { v4: uuidv4 } = require('uuid');
const QRCode    = require('qrcode');

const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    makeCacheableSignalKeyStore,
    fetchLatestBaileysVersion,
    Browsers
} = require('@whiskeysockets/baileys');

const log    = require('./utility/logs.js');
const { createUser, addUser, deleteUser, rmSession } = require('./system/editconfig.js');
const utils  = require('./utility/utils.js');
const sessionSync = require('./system/sessionSync.js');
const healthGuard = require('./system/healthGuard.js');

// Zombie/OOM prevention — memory watchdog + crash pe clean exit
healthGuard.start();

global.client = {
    commands:        new Map(),
    events:          new Map(),
    accounts:        new Map(),
    cooldowns:       new Map(),
    mainPath:        process.cwd(),
    eventRegistered: new Map(),
    handleReaction:  new Map(),
    handleReply:     new Map(),
    onlines:         []
};

global.data = {
    threadInfo:      new Map(),
    threadData:      new Map(),
    userName:        new Map(),
    userBanned:      new Map(),
    threadBanned:    new Map(),
    commandBanned:   new Map(),
    threadAllowNSFW: [],
    allUserID:       [],
    allCurrenciesID: [],
    allThreadID:     new Map()
};

global.config = {};
global.utils  = utils;
global.send   = require('./utility/send.js');

const configValue = JSON.parse(fs.readFileSync('./config.json', 'utf-8'));
for (const k in configValue) global.config[k] = configValue[k];

const { Sequelize, sequelize } = require('./system/database/index.js');
const models = require('./system/database/model.js')({ Sequelize, sequelize });

const app  = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = 'deadlydev_md_kashif_raza_secret_2024';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function readBots() {
    delete require.cache[require.resolve('./bots.json')];
    return JSON.parse(fs.readFileSync('./bots.json', 'utf-8'));
}

function writeBots(data) {
    fs.writeFileSync('./bots.json', JSON.stringify(data, null, 2));
    delete require.cache[require.resolve('./bots.json')];
    sessionSync.markDirty(); // bots.json change → backup
}

function verifyToken(req, res, next) {
    const token = req.headers['authorization']?.split(' ')[1] || req.query.token;
    const botid = req.headers['x-botid'] || req.query.botid;
    if (!token || !botid) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const bots    = readBots();
        const botData = bots.find(b => b.uid === botid);
        if (!botData || botData.token !== token) return res.status(401).json({ error: 'Invalid token' });
        jwt.verify(token, JWT_SECRET);
        req.botid = botid;
        next();
    } catch {
        return res.status(401).json({ error: 'Token expired or invalid' });
    }
}

// ── Pending sessions Map ──────────────────────────────────────────────────
const pendingSessions = new Map();

// ── Load commands ─────────────────────────────────────────────────────────
const commandsPath = './raza/commands';
const eventspath   = './raza/events';

log('Loading commands...', 'load');
for (const file of readdirSync(commandsPath).filter(f => f.endsWith('.js') && !global.config.disabledcmds.includes(f))) {
    try {
        delete require.cache[require.resolve(`${commandsPath}/${file}`)];
        const mod = require(`${commandsPath}/${file}`);
        if (!mod.config?.name || !mod.config?.category)      { log(`Skipped ${file}: missing name or category`, 'warn'); continue; }
        if (!mod.config.hasOwnProperty('prefix'))             { log(`Skipped ${file}: missing prefix field`, 'warn'); continue; }
        if (global.client.commands.has(mod.config.name))     { log(`Skipped ${file}: duplicate command name`, 'warn'); continue; }
        global.client.commands.set(mod.config.name, mod);
        log(`Loaded command: ${chalk.blueBright(mod.config.name)}`, 'load');
    } catch (err) {
        log(`Failed to load ${file}: ${err.message}`, 'error');
    }
}

log('Loading events...', 'load');
for (const file of readdirSync(eventspath).filter(f => f.endsWith('.js') && !global.config.disabledevnts.includes(f))) {
    try {
        delete require.cache[require.resolve(`${eventspath}/${file}`)];
        const mod = require(`${eventspath}/${file}`);
        if (!mod.config?.name)                            { log(`Skipped ${file}: missing name`, 'warn'); continue; }
        if (global.client.events.has(mod.config.name))   { log(`Skipped ${file}: duplicate event name`, 'warn'); continue; }
        global.client.events.set(mod.config.name, mod);
        log(`Loaded event: ${chalk.blueBright(mod.config.name)}`, 'load');
    } catch (err) {
        log(`Failed to load event ${file}: ${err.message}`, 'error');
    }
}

// ── Express Routes ────────────────────────────────────────────────────────

app.get('/api/commands', (req, res) => {
    res.json(Array.from(global.client.commands.values()).map(c => c.config));
});

app.get('/api/stats', (req, res) => {
    res.json({
        activeBots:    global.client.accounts.size,
        totalCommands: global.client.commands.size,
        totalEvents:   global.client.events.size,
        accounts: Array.from(global.client.accounts.values()).map(a => ({ name: a.name, botid: a.botid, time: a.time }))
    });
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password required.' });
    const bots  = readBots();
    const found = bots.find(b => b.username === username && b.password === password);
    if (!found) return res.status(400).json({ error: 'Wrong username or password.' });
    const token = jwt.sign({ username, uid: found.uid }, JWT_SECRET, { expiresIn: '24h' });
    const idx   = bots.findIndex(b => b.uid === found.uid);
    bots[idx].token = token;
    writeBots(bots);
    return res.json({ token, botid: found.uid, name: found.name });
});

app.post('/api/create-session', async (req, res) => {
    const { method, phone, botname, prefix, username, password, botadmin } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password are required.' });
    const bots = readBots();
    if (bots.find(b => b.username === username)) return res.status(400).json({ error: 'Username already taken.' });

    const sessionId = uuidv4();
    try {
        await createPendingSession(sessionId, method || 'qr', phone, {
            botname: botname || 'DeadlyDev MD Bot',
            prefix:  prefix  || '.',
            username, password,
            botadmin: botadmin || ''
        });
        // Always return sessionId immediately; pairing code arrives via polling /api/session-status
        return res.json({ sessionId });
    } catch (err) {
        return res.status(400).json({ error: err.message });
    }
});

app.get('/api/session-status/:sessionId', (req, res) => {
    const sess = pendingSessions.get(req.params.sessionId);
    if (!sess) return res.json({ status: 'not_found' });
    return res.json({
        status:      sess.status,
        qr:          sess.qr          || null,
        pairingCode: sess.pairingCode  || null,
        error:       sess.error        || null,
        phone:       sess.finalPhone   || null,
        token:       sess.token        || null,
        botid:       sess.botid        || null
    });
});

app.delete('/api/cancel-session/:sessionId', (req, res) => {
    const sess = pendingSessions.get(req.params.sessionId);
    if (sess) {
        try { sess.sock.end(); } catch {}
        pendingSessions.delete(req.params.sessionId);
        fs.removeSync(`sessions/temp_${req.params.sessionId}`);
    }
    return res.json({ success: true });
});

app.get('/api/profile', verifyToken, (req, res) => {
    const bots    = readBots();
    const botData = bots.find(b => b.uid === req.botid);
    if (!botData) return res.status(404).json({ error: 'Bot not found.' });
    const account = global.client.accounts.get(req.botid);
    return res.json({
        name:    botData.name,
        uid:     botData.uid,
        botname: botData.botname,
        prefix:  botData.prefix,
        admins:  botData.admins || [],
        time:    account ? account.time : 0,
        online:  global.client.onlines.includes(req.botid)
    });
});

app.post('/api/configure', verifyToken, (req, res) => {
    const { type, content } = req.body;
    const bots = readBots();
    const idx  = bots.findIndex(b => b.uid === req.botid);
    if (idx === -1) return res.status(404).json({ error: 'Bot not found.' });
    switch (type) {
        case 'prefix':
            if (!content || content.length > 5) return res.status(400).json({ error: 'Invalid prefix.' });
            bots[idx].prefix = content; break;
        case 'botname':
            if (!content) return res.status(400).json({ error: 'Bot name required.' });
            bots[idx].botname = content; break;
        case 'admin': {
            if (!content) return res.status(400).json({ error: 'Admin phone required.' });
            const jid = content.replace(/[^0-9]/g,'') + '@s.whatsapp.net';
            if (!bots[idx].admins.includes(jid)) bots[idx].admins.push(jid);
            break;
        }
        case 'removeadmin': {
            if (!content) return res.status(400).json({ error: 'Admin phone required.' });
            const rphone = content.replace(/[^0-9]/g, '');
            bots[idx].admins = (bots[idx].admins || []).filter(a => a.replace(/[^0-9]/g, '') !== rphone);
            break;
        }
        case 'allowinbox':
            bots[idx].allowinbox = content === 'true' || content === true || content === 'on';
            break;
        case 'autoreact':
            bots[idx].autoreact = content === 'true' || content === true || content === 'on';
            break;
        default: return res.status(400).json({ error: 'Unknown config type.' });
    }
    writeBots(bots);
    return res.json({ success: true, message: `${type} updated successfully.` });
});

app.post('/api/logout', verifyToken, async (req, res) => {
    const botid = req.botid;
    try {
        const acc = global.client.accounts.get(botid);
        if (acc?._sock)       { try { acc._sock.end(); }          catch {} }
        if (acc?._intervalId) { clearInterval(acc._intervalId); }
        global.client.accounts.delete(botid);
        const i = global.client.onlines.indexOf(botid);
        if (i > -1) global.client.onlines.splice(i, 1);
        global.client.handleReply.delete(botid);
        global.client.handleReaction.delete(botid);
        global.data.allThreadID.delete(botid);
        await rmSession(botid);
        await deleteUser(botid);
        sessionSync.backupNow('web-logout').catch(() => {});
        return res.json({ success: true, message: 'Logged out successfully.' });
    } catch (err) {
        return res.status(400).json({ error: `Logout failed: ${err.message}` });
    }
});

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

app.use((req, res) => {
    res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

const server = app.listen(PORT, () => {
    log(`DeadlyDev MD Bot server started on port ${chalk.blueBright(PORT)}`, 'system');
}).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        log(`Port ${PORT} already in use. Exiting so supervisor can restart...`, 'warn');
        process.exit(1);
    } else {
        log(`Server error: ${err.message}`, 'error');
        process.exit(1);
    }
});

process.on('SIGTERM', () => {
    // Deploy/restart se PEHLE session GitHub pe save karo (Render free tier fix)
    sessionSync.backupNow('shutdown').catch(() => {}).finally(() => { server.close(); process.exit(0); });
    setTimeout(() => { server.close(); process.exit(0); }, 12000).unref();
});
process.on('SIGINT',  () => { server.close(); process.exit(0); });

// ── Keep-alive: Render free tier 15 min inactivity pe spin-down karta hai ──
// Khud ko har 10 min ping karo taaki service zinda rahe (baaki backup system
// hai hi — agar phir bhi restart ho jaye to restore() sab wapas la dega).
const SELF_URL = process.env.RENDER_EXTERNAL_URL;
if (SELF_URL) {
    setInterval(() => {
        fetch(`${SELF_URL}/api/stats`).catch(() => {});
    }, 10 * 60 * 1000).unref();
    log(`Keep-alive enabled → ${SELF_URL}/api/stats (every 10 min)`, 'system');
}

// ── Baileys socket factory ────────────────────────────────────────────────

async function makeSocket(sessionPath) {
    const { state, saveCreds } = await useMultiFileAuthState(sessionPath);
    let version;
    try {
        // fetchLatestBaileysVersion ka koi built-in timeout NAHI hai — network
        // issue pe forever hang (reconnect freeze ka ek source). 10s cap.
        let timer = null;
        const r = await Promise.race([
            fetchLatestBaileysVersion(),
            new Promise((_, rej) => {
                timer = setTimeout(() => rej(new Error('version fetch timeout')), 10000);
            })
        ]);
        version = r.version;
        if (timer) clearTimeout(timer);
    } catch {
        version = [2, 3000, 1015901307];
    }

    // CRITICAL: `version` ko makeWASocket me PASS karna zaroori hai!
    // Agar version pass nahi hota to Baileys apna PURANA built-in version
    // use karta hai → WhatsApp server messages naye binary format me bhejta
    // hai jo decode nahi hote → msg.message EMPTY aata hai → bot kabhi
    // reply nahi karta (ye hi asli "no reply" bug tha).
    const sock = makeWASocket({
        version,
        auth: {
            creds: state.creds,
            keys:  makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' })),
        },
        printQRInTerminal: false,
        logger:            pino({ level: 'silent' }),
        browser:           Browsers.ubuntu('Chrome'),
        syncFullHistory:   false,
        getMessage:        async () => ({ conversation: '' })
    });

    // saveCreds ko wrap karo: session folder move/restart ke waqt ENOENT
    // error unhandled rejection ban ke logs me spam karta tha
    const safeSaveCreds = async () => {
        try { await saveCreds(); }
        catch (err) { log(`saveCreds failed: ${err.message}`, 'warn'); }
    };

    return { sock, saveCreds: safeSaveCreds };
}

// ── Pending session (QR / phone pairing) ─────────────────────────────────

async function createPendingSession(sessionId, method, phoneNum, botData) {
    const sessionPath = `sessions/temp_${sessionId}`;
    fs.ensureDirSync(sessionPath);

    const session = {
        sock:            null,
        status:          'connecting',
        qr:              null,
        pairingCode:     null,
        finalPhone:      null,
        error:           null,
        botData,
        phoneNum,
        pairingRequested: false
    };
    pendingSessions.set(sessionId, session);

    // Set a 3-minute timeout — clean up if user never scans/enters code
    const timeoutId = setTimeout(() => {
        const s = pendingSessions.get(sessionId);
        if (s && s.status !== 'connected') {
            s.status = 'error';
            s.error  = 'Session timed out. Please try again.';
            pendingSessions.delete(sessionId);
            try { s.sock?.end(); } catch {}
            setTimeout(() => fs.removeSync(sessionPath), 3000);
        }
    }, 3 * 60 * 1000);

    async function connect() {
        const s = pendingSessions.get(sessionId);
        if (!s) return;

        const { sock, saveCreds } = await makeSocket(sessionPath);
        s.sock = sock;

        sock.ev.on('creds.update', saveCreds);

        sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
            const sess = pendingSessions.get(sessionId);
            if (!sess) return;

            if (qr) {
                if (method === 'phone' && phoneNum && !sess.pairingRequested) {
                    sess.pairingRequested = true;
                    try {
                        const cleanPhone = String(phoneNum).replace(/[^0-9]/g, '');
                        const rawCode    = await sock.requestPairingCode(cleanPhone);
                        const code       = rawCode?.match(/.{1,4}/g)?.join('-') || rawCode;
                        sess.pairingCode = code;
                        sess.status      = 'pairing';
                        log(`Pairing code generated for ${cleanPhone}: ${code}`, 'system');
                    } catch (err) {
                        sess.status = 'error';
                        sess.error  = `Pairing code failed: ${err.message}`;
                        log(`Pairing code error: ${err.message}`, 'error');
                    }
                } else if (method !== 'phone') {
                    try {
                        sess.qr     = await QRCode.toDataURL(qr);
                        sess.status = 'qr_ready';
                    } catch {}
                }
            }

            if (connection === 'open') {
                clearTimeout(timeoutId);
                sess.status     = 'connected';
                const rawJid    = sock.user?.id || '';
                const botPhone  = rawJid.split(':')[0].split('@')[0] || phoneNum || sessionId;
                sess.finalPhone = botPhone;
                log(`Session connected: ${botPhone}`, 'system');
                await finalizeSession(sessionId, botPhone, sock);
            }

            if (connection === 'close') {
                const statusCode = lastDisconnect?.error?.output?.statusCode;

                // FINALIZED session ka close yahan handle NAHI hota — uska
                // lifecycle handler (attachLifecycle) khud reconnect karta hai.
                // Yahan dobara connect() karna = duplicate socket = storm.
                if (sess.finalized) return;

                log(`Pending session closed (code: ${statusCode}, pairingDone: ${sess.pairingRequested})`, 'warn');

                if (statusCode === DisconnectReason.loggedOut || statusCode === 401 || statusCode === 403) {
                    clearTimeout(timeoutId);
                    sess.status = 'error';
                    sess.error  = 'Authentication failed. Please try again.';
                    pendingSessions.delete(sessionId);
                    setTimeout(() => fs.removeSync(sessionPath), 3000);
                } else if (sess.pairingRequested) {
                    // Normal: WhatsApp closes connection after code entry, then reconnects to complete auth
                    // We must reconnect so the saved creds are used to finalize the session
                    log(`Reconnecting after pairing code verification...`, 'system');
                    setTimeout(() => connect(), 1500);
                } else {
                    // Closed before pairing was requested
                    clearTimeout(timeoutId);
                    sess.status = 'error';
                    sess.error  = 'Connection dropped. Please try again.';
                    pendingSessions.delete(sessionId);
                    setTimeout(() => fs.removeSync(sessionPath), 3000);
                }
            }
        });
    }

    await connect();
    return null;
}

async function finalizeSession(sessionId, botPhone, tempSock) {
    const sess = pendingSessions.get(sessionId);
    if (!sess) return;
    sess.finalized = true; // is session ka close ab pairing-handler me na aaye (storm fix)

    const tempPath  = `sessions/temp_${sessionId}`;
    const finalPath = `sessions/${botPhone}`;

    // Small delay to let WhatsApp finish its handshake before moving files
    await new Promise(r => setTimeout(r, 2000));

    if (fs.existsSync(tempPath)) {
        if (fs.existsSync(finalPath)) fs.removeSync(finalPath);
        try { fs.moveSync(tempPath, finalPath, { overwrite: true }); } catch {}
        // CRITICAL FIX: live socket abhi bhi PURANE tempPath pe creds/keys
        // likh raha hai. tempPath ko finalPath ka symlink bana do taake
        // session keys save hoti rahein — warna "ENOENT creds.json.tmp"
        // errors aate hain aur koi bhi reconnect STALE keys load karta hai
        // jisse decryption toot jati hai.
        try { fs.symlinkSync(path.resolve(finalPath), tempPath, 'dir'); } catch {}
    }

    const botName = tempSock.user?.name || botPhone;
    const { botname, prefix, username, password, botadmin } = sess.botData;

    let botToken = null;
    if (!readBots().find(b => b.uid === String(botPhone))) {
        botToken = jwt.sign({ username, uid: botPhone }, JWT_SECRET, { expiresIn: '24h' });
        await createUser(botName, botPhone, botname, prefix, username, password, '', '', botToken, botadmin);
    } else {
        const existing = readBots().find(b => b.uid === String(botPhone));
        botToken = existing?.token || null;
    }

    // Store token + botid so the frontend can auto-redirect to dashboard
    const sessRef = pendingSessions.get(sessionId);
    if (sessRef) { sessRef.token = botToken; sessRef.botid = String(botPhone); }

    // Keep session alive for 60s so frontend can read token before it disappears
    setTimeout(() => pendingSessions.delete(sessionId), 60000);

    // Reuse the already-connected socket — DO NOT close it and reconnect
    // Closing the socket mid-session causes WhatsApp to show "couldn't link device"
    await bootBot(tempSock, botPhone, botName);

    // Naya bot pair hua — session FURSAT GitHub pe save karo
    // (Render restart ho gaya to bhi ye session mehfooz rahega)
    sessionSync.markDirty(5000);
}

// ── Reconnect coordination (STORM PREVENTATION) ──────────────────────────
// Purane code me startBot() + bootBot() dono connection.update handlers
// lagate the → har disconnect pe 2 reconnects → unke 2-2 handlers →
// 4, 8, 16 sockets... exponential storm (WhatsApp 428/503/440 conflicts).
// Ab: har socket pe SIRF EK lifecycle handler (guard ke sath), connecting
// lock (duplicate startBot skip), aur exponential backoff (5s→10s→20s...60s max).
const reconnectState = new Map(); // botId -> { connecting, attempts }

function scheduleReconnect(botId) {
    if (global.client.accounts.has(botId)) {
        log(`Bot ${botId} pehle se online hai — reconnect skip`, 'warn');
        return;
    }
    const st = reconnectState.get(botId) || { connecting: false, attempts: 0 };
    st.attempts++;
    reconnectState.set(botId, st);
    const delay = Math.min(5000 * Math.pow(2, st.attempts - 1), 60000) + Math.floor(Math.random() * 3000);
    log(`Reconnecting ${chalk.blueBright(botId)} in ${Math.round(delay / 1000)}s (try ${st.attempts})...`, 'warn');
    setTimeout(() => startBot(botId).catch(err => log(`Failed to start ${botId}: ${err.message}`, 'error')), delay);
}

function handleDisconnect(sock, botId, code) {
    // Sirf ACTIVE socket ka close process karo — stale storm sockets ignore
    const acc = global.client.accounts.get(botId);
    if (acc && acc._sock && acc._sock !== sock) {
        log(`Stale socket closed for ${botId} — ignoring`, 'warn');
        return;
    }
    log(`Bot ${chalk.red(botId)} disconnected (code: ${code})`, 'error');

    // connecting lock release (warna agli startBot deadlock ho jati)
    const st = reconnectState.get(botId);
    if (st) st.connecting = false;

    if (acc?._intervalId) clearInterval(acc._intervalId);
    global.client.accounts.delete(botId);
    const i = global.client.onlines.indexOf(botId);
    if (i > -1) global.client.onlines.splice(i, 1);
    global.client.handleReply.delete(botId);
    global.client.handleReaction.delete(botId);
    global.data.allThreadID.delete(botId);

    if (code === DisconnectReason.loggedOut || code === 401 || code === 403) {
        log(`Bot ${chalk.red(botId)} logged out. Removing.`, 'error');
        rmSession(botId).catch(() => {});
        deleteUser(botId).catch(() => {});
        sessionSync.backupNow('logout').catch(() => {});
    } else {
        scheduleReconnect(botId);
    }
}

function attachLifecycle(sock, botId) {
    if (sock.__lifecycleAttached) return; // duplicate handler guard
    sock.__lifecycleAttached = true;
    sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
        if (connection === 'open') {
            const st = reconnectState.get(botId);
            if (st) { st.attempts = 0; st.connecting = false; } // success — reset backoff + lock
            const name = sock.user?.name || botId;
            await bootBot(sock, botId, name);
        }
        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            handleDisconnect(sock, botId, code);
        }
    });
}

// ── Start bot from saved session ─────────────────────────────────────────

async function startBot(botId) {
    const sessionPath = `sessions/${botId}`;
    if (!fs.existsSync(sessionPath)) {
        log(`Session folder not found for ${botId}`, 'error');
        return;
    }

    // STORM GUARD: agar isi bot ka connect already chal raha hai to duplicate skip
    const st = reconnectState.get(botId) || { connecting: false, attempts: 0 };
    if (st.connecting) {
        log(`startBot(${botId}) already in progress — duplicate skipped`, 'warn');
        return;
    }
    st.connecting = true;
    reconnectState.set(botId, st);

    try {
        const { sock, saveCreds } = await makeSocket(sessionPath);
        sock.ev.on('creds.update', () => { saveCreds(); sessionSync.markDirty(); });
        attachLifecycle(sock, botId); // SIRF EK handler (open → bootBot, close → handleDisconnect)
    } catch (err) {
        st.connecting = false;
        throw err;
    }
}

async function bootBot(sock, botId, name) {
    // Lifecycle sabse pehle — finalizeSession se aane wale sockets ke liye
    // (startBot wale pe guard laga hota hai, double attach nahi hota)
    attachLifecycle(sock, botId);

    if (global.client.accounts.has(botId)) {
        const acc = global.client.accounts.get(botId);
        acc._sock = sock;
        return;
    }

    const bots    = readBots();
    const botIdx  = bots.findIndex(b => b.uid === botId);
    const botData = bots[botIdx];
    const savedTime = botData?.time || 0;

    // Ensure bot's own number is always in its admin list
    if (botIdx !== -1) {
        const ownJid = botId + '@s.whatsapp.net';
        if (!bots[botIdx].admins) bots[botIdx].admins = [];
        const alreadyIn = bots[botIdx].admins.some(a => a.replace(/[^0-9]/g, '') === botId);
        if (!alreadyIn) {
            bots[botIdx].admins.unshift(ownJid);
            writeBots(bots);
            log(`Auto-added bot UID ${botId} to its own admin list`, 'system');
        }
    }

    global.client.accounts.set(botId, { name, botid: botId, time: savedTime, _sock: sock });
    global.client.handleReply.set(botId, []);
    global.client.handleReaction.set(botId, []);
    global.data.allThreadID.set(botId, []);

    const intervalId = setInterval(() => {
        const acc = global.client.accounts.get(botId);
        if (!acc) { clearInterval(intervalId); return; }
        acc.time += 1;
    }, 1000);

    const acc = global.client.accounts.get(botId);
    if (acc) acc._intervalId = intervalId;

    require('./system/listen.js')({ sock, models });

    global.client.onlines.push(botId);
    log(`Bot ${chalk.blueBright(name)} (${botId}) is now online!`, 'login');

    const idx = bots.findIndex(b => b.uid === botId);
    if (idx !== -1 && (!bots[idx].name || bots[idx].name === botId)) {
        bots[idx].name = name;
        writeBots(bots);
    }
}

// ── Restart utility ───────────────────────────────────────────────────────

global.utils.restartBot = async function(botId, notifyJid) {
    const acc = global.client.accounts.get(botId);
    if (acc?._sock)       { try { acc._sock.end(); } catch {} }
    if (acc?._intervalId) { clearInterval(acc._intervalId); }

    global.client.accounts.delete(botId);
    const i = global.client.onlines.indexOf(botId);
    if (i > -1) global.client.onlines.splice(i, 1);
    global.client.handleReply.delete(botId);
    global.client.handleReaction.delete(botId);
    global.data.allThreadID.delete(botId);

    await new Promise(r => setTimeout(r, 2000));
    await startBot(botId);
};

process.on('unhandledRejection', (reason) => {
    log(`Unhandled rejection: ${reason}`, 'error');
});

// ── Startup: load saved sessions ──────────────────────────────────────────

(async () => {
    // ── PEHLE GitHub se session restore karo (Render free tier fix) ──
    // Render har deploy/restart pe sessions/ wipe kar deta hai.
    if (sessionSync.enabled()) {
        await sessionSync.restore();
    } else {
        log('Session backup DISABLED — Render → Environment me GH_TOKEN + GH_BACKUP_REPO set karein!', 'warn');
    }

    await sequelize.authenticate();
    log('Database connected.', 'system');

    fs.ensureDirSync('sessions');

    // Clean up any stuck temp sessions from previous runs
    const allFolders = fs.readdirSync('sessions');
    for (const f of allFolders) {
        if (f.startsWith('temp_')) {
            try {
                const p = `sessions/${f}`;
                // Symlink ho to sirf link hatao (asli session delete na ho!)
                if (fs.lstatSync(p).isSymbolicLink()) fs.unlinkSync(p);
                else fs.removeSync(p);
                log(`Cleaned temp session: ${f}`, 'warn');
            } catch {}
        }
    }

    const sessionFolders = fs.readdirSync('sessions').filter(f => {
        try { return !f.startsWith('temp_') && fs.statSync(`sessions/${f}`).isDirectory(); } catch { return false; }
    });

    if (sessionFolders.length === 0) {
        log('No sessions found. Add a bot via the web panel.', 'warn');
        return;
    }

    for (const botId of sessionFolders) {
        if (global.client.accounts.has(botId)) continue;
        log(`Loading session: ${chalk.blueBright(botId)}`, 'load');
        startBot(botId).catch(err => log(`Failed to start ${botId}: ${err.message}`, 'error'));
    }
})();
