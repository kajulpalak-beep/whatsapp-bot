const store = require('../../system/mongoFiles.js');

module.exports.config = {
    name: 'zong',
    version: '1.0',
    permission: 0,
    category: 'files',
    cooldowns: 2,
    prefix: true,
    description: 'Get a .sip file (no repeat until all files are sent)'
};

module.exports.run = async function({ sock, msg }) {
    return store.sendNextFile(sock, msg, 'sip');
};
