const chalk = require('chalk');
const moment = require('moment-timezone');

function getTime() {
    return moment.tz('Asia/Karachi').format('HH:mm:ss DD/MM/YYYY');
}

function log(msg, type = 'info') {
    const time = getTime();
    const types = {
        info:    chalk.hex('#25D366')(`[INFO]`),
        load:    chalk.hex('#2ED573')(`[LOAD]`),
        error:   chalk.hex('#FF6348')(`[ERROR]`),
        cmd:     chalk.hex('#FFA502')(`[CMD]`),
        evnt:    chalk.hex('#1E90FF')(`[EVENT]`),
        login:   chalk.hex('#7BED9F')(`[LOGIN]`),
        system:  chalk.hex('#25D366')(`[SYSTEM]`),
        warn:    chalk.hex('#ECCC68')(`[WARN]`)
    };
    const label = types[type] || types.info;
    console.log(`${chalk.gray(time)} ${label} ${msg}`);
}

log.login    = (msg) => log(msg, 'login');
log.commands = (msg) => log(msg, 'cmd');
log.events   = (msg) => log(msg, 'evnt');
log.error    = (msg) => log(msg, 'error');
log.warn     = (msg) => log(msg, 'warn');
log.system   = (msg) => log(msg, 'system');

module.exports = log;
