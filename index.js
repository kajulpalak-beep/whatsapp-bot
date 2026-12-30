console.clear();
const { spawn } = require('child_process');
const chalk = require('chalk');

let restartCount = 0;
const MAX_RESTARTS = 10;

function startBot(message) {
    if (message) console.log(chalk.hex('#25D366')(message.toUpperCase()));

    const child = spawn('node', ['--trace-warnings', '--async-stack-traces', '--no-warnings', 'main.js'], {
        cwd: __dirname,
        stdio: 'inherit',
        shell: true
    });

    child.on('close', (code) => {
        if (code !== 0 && restartCount < MAX_RESTARTS) {
            restartCount++;
            console.log(chalk.hex('#FF4757')(`[DeadlyDev MD] Restarting... (${restartCount}/${MAX_RESTARTS})`));
            setTimeout(() => startBot('DeadlyDev MD Bot Restarting'), 3000);
        } else if (restartCount >= MAX_RESTARTS) {
            console.log(chalk.red('[DeadlyDev MD] Max restarts reached. Please check your configuration.'));
        }
    });

    child.on('error', (err) => {
        console.error(chalk.red('[DeadlyDev MD] Error: ' + JSON.stringify(err)));
    });
}

console.log(chalk.hex('#25D366') ('╔══════════════════════════════════════╗'));
console.log(chalk.hex('#25D366') ('║     DeadlyDev MD Bot Starting...     ║'));
console.log(chalk.hex('#128C7E') ('║       Made with ❤️  by Kashif Raza    ║'));
console.log(chalk.hex('#25D366') ('╚══════════════════════════════════════╝'));

startBot();
