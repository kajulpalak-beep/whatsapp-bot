const fs = require('fs-extra');
const chalk = require('chalk');
const log = require('../utility/logs.js');

const BOTS_FILE = 'bots.json';

function readBots() {
    delete require.cache[require.resolve('../bots.json')];
    return JSON.parse(fs.readFileSync(BOTS_FILE, 'utf-8'));
}

function writeBots(data) {
    fs.writeFileSync(BOTS_FILE, JSON.stringify(data, null, 2));
    delete require.cache[require.resolve('../bots.json')];
}

module.exports.createUser = async function(name, userID, botName, botPrefix, username, password, thumbSrc, profileUrl, token, botAdmin) {
    const bots = readBots();
    if (bots.find(b => b.uid === userID)) return;
    const admins = botAdmin ? [String(botAdmin)] : [];
    bots.push({
        name,
        uid: String(userID),
        botname: botName || 'DeadlyDev MD Bot',
        prefix: botPrefix || '.',
        admins,
        username,
        password,
        time: 0,
        token: token || ''
    });
    writeBots(bots);
    log(`Created bot ${chalk.blueBright(name)} in bots.json`, 'load');
};

module.exports.addUser = async function(name, userID) {
    const bots = readBots();
    if (bots.find(b => b.uid === String(userID))) return;
    bots.push({
        name,
        uid: String(userID),
        botname: 'DeadlyDev MD Bot',
        prefix: '.',
        admins: [],
        time: 0
    });
    writeBots(bots);
    log(`Added ${chalk.blueBright(name)} to bots.json`, 'load');
};

module.exports.deleteUser = async function(userID) {
    const bots = readBots();
    const idx = bots.findIndex(b => b.uid === String(userID));
    if (idx !== -1) bots.splice(idx, 1);
    writeBots(bots);
};

module.exports.rmSession = async function(userID) {
    try {
        fs.removeSync(`sessions/${userID}`);
    } catch {}
};
