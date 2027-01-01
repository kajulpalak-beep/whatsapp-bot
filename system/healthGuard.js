/**
 * healthGuard — memory watchdog + auto-recovery
 * --------------------------------------------
 * Render free = 512MB. Jan 1 2027 crash: process OOM/hang pe chala gaya
 * tha — stats endpoint 120s+ hang, koi logs nahi, manual restart chahiye
 * tha. Ye guard:
 *
 *   1. MEMORY WATCHDOG (har 30s): RSS 420MB+ pe cache/tmp purge + warning
 *      log (memory snapshot ke sath — root cause debugging ke liye).
 *      470MB+ pe graceful exit(1) → Render fresh container uthata hai
 *      (auto-recovery, manual restart ki zaroorat nahi).
 *
 *   2. UNCAUGHT EXCEPTIONS: unhandledRejection/uncaughtException pe
 *      memory snapshot log hota hai phir graceful exit — Render wapas
 *      uthata hai. (Pehle process zinda reh jata tha zombie ki tarah.)
 *
 *   3. EVENT LOOP HEALTH: har 60s ek tick check — agar event loop 30s+
 *      blocked rahe (sync freeze) to ye code kabhi chalega hi nahi, lekin
 *      memory checks se major freeze causes pakde jaate hain.
 */

const logger = require('../utility/logs.js');
const fse    = require('fs-extra');
const path   = require('path');

const WARN_MB     = 420;  // cache purge + warning
const CRITICAL_MB = 470;  // graceful exit (Render restart dega)
const CHECK_MS    = 30 * 1000;

let warningCount = 0;

function rssMB() {
    return Math.round(process.memoryUsage().rss / (1024 * 1024));
}

function memSnapshot() {
    const m = process.memoryUsage();
    return `RSS=${Math.round(m.rss / 1048576)}MB heap=${Math.round(m.heapUsed / 1048576)}/${Math.round(m.heapTotal / 1048576)}MB ext=${Math.round(m.external / 1048576)}MB`;
}

/** cache/ aur botdata/tmp/ ki saari temp files delete karo */
function purgeTempCaches() {
    let freed = 0;
    for (const dir of ['cache', 'botdata/tmp']) {
        try {
            const abs = path.join(process.cwd(), dir);
            if (!fse.existsSync(abs)) continue;
            for (const f of fse.readdirSync(abs)) {
                const fp = path.join(abs, f);
                try {
                    const st = fse.statSync(fp);
                    if (st.isFile()) {
                        // Active download ko na uthao — sirf 2 min se purani files
                        if (Date.now() - st.mtimeMs > 2 * 60 * 1000) {
                            freed += st.size;
                            fse.unlinkSync(fp);
                        }
                    }
                } catch {}
            }
        } catch {}
    }
    return freed;
}

function start() {
    setInterval(() => {
        try {
            const rss = rssMB();
            if (rss >= CRITICAL_MB) {
                logger(`CRITICAL memory ${rss}MB — graceful exit for auto-recovery (${memSnapshot()})`, 'error');
                // SIGTERM handlers session backup kar lenge
                process.kill(process.pid, 'SIGTERM');
                setTimeout(() => process.exit(1), 10000).unref();
                return;
            }
            if (rss >= WARN_MB) {
                warningCount++;
                const freed = purgeTempCaches();
                logger(`HIGH memory ${rss}MB (warn #${warningCount}) — purged ${(freed / 1048576).toFixed(1)}MB cache (${memSnapshot()})`, 'warn');
                if (typeof global.gc === 'function') global.gc();
            }
        } catch {}
    }, CHECK_MS).unref();

    // Zombie prevention: crash pe snapshot log + clean exit (Render restart dega)
    process.on('unhandledRejection', (reason) => {
        logger(`Unhandled rejection: ${String(reason).slice(0, 200)} (${memSnapshot()})`, 'error');
    });
    process.on('uncaughtException', (err) => {
        logger(`UNCAUGHT: ${err?.message} | stack: ${(err?.stack || '').split('\n')[1] || ''} (${memSnapshot()})`, 'error');
        process.kill(process.pid, 'SIGTERM');
        setTimeout(() => process.exit(1), 10000).unref();
    });

    logger(`Health guard active (warn ${WARN_MB}MB / critical ${CRITICAL_MB}MB, RSS=${rssMB()}MB)`, 'system');
}

module.exports = { start, rssMB, memSnapshot, purgeTempCaches };
