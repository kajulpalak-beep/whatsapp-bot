const store = require('../../system/mongoFiles.js');

module.exports.config = {
    name: 'naeem',
    version: '1.0',
    permission: 0,
    category: 'files',
    cooldowns: 2,
    prefix: true,
    description: 'Get a random file from ALL formats (sip/hc/ziv/dark) — no repeat until all are sent'
};

module.exports.run = async function({ sock, msg }) {
    return store.sendNextFile(sock, msg, 'all');
};
