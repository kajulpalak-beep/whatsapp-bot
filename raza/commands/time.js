const BORDER = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX    = '█▬▬▬▬▬▬▬▬▬▬▬▬█';

const days   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];

module.exports.config = {
    name: 'time',
    version: '1.0',
    permission: 0,
    category: 'Utility',
    cooldowns: 3,
    prefix: true,
    description: 'Show current Pakistan date and time'
};

module.exports.run = async function({ sock, msg }) {
    const jid  = msg.key.remoteJid;
    const now  = new Date();
    const pk   = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Karachi' }));
    const time = now.toLocaleTimeString('en-US', { timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    const date = `${days[pk.getDay()]}, ${pk.getDate()} ${months[pk.getMonth()]} ${pk.getFullYear()}`;

    return sock.sendMessage(jid, {
        text:
`${BORDER}

${BOX}
█  🕐 𝐏𝐚𝐤𝐢𝐬𝐭𝐚𝐧 𝐓𝐢𝐦𝐞  █
${BOX}
█  ⏰ ${time}
█  📅 ${date}
█  🌍 𝐓𝐢𝐦𝐞𝐳𝐨𝐧𝐞: Asia/Karachi (PKT)
${BOX}`
    }, { quoted: msg });
};
