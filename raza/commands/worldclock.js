const BORDER = '█▬▬ஜ۩۞۩ஜ▬▬▬█';
const BOX    = '█▬▬▬▬▬▬▬▬▬▬▬▬█';

const cities = [
    { name: '🇵🇰 Pakistan  ', tz: 'Asia/Karachi'        },
    { name: '🇮🇳 India     ', tz: 'Asia/Kolkata'        },
    { name: '🇦🇪 UAE Dubai ', tz: 'Asia/Dubai'          },
    { name: '🇸🇦 Saudi KSA ', tz: 'Asia/Riyadh'         },
    { name: '🇹🇷 Turkey    ', tz: 'Europe/Istanbul'     },
    { name: '🇬🇧 UK London ', tz: 'Europe/London'       },
    { name: '🇺🇸 USA NY    ', tz: 'America/New_York'    },
    { name: '🇺🇸 USA LA    ', tz: 'America/Los_Angeles' },
    { name: '🇯🇵 Japan     ', tz: 'Asia/Tokyo'          },
    { name: '🇦🇺 Australia ', tz: 'Australia/Sydney'    },
];

module.exports.config = {
    name: 'worldclock',
    version: '1.0',
    permission: 0,
    category: 'Utility',
    cooldowns: 5,
    prefix: true,
    description: 'Show time in major cities around the world'
};

module.exports.run = async function({ sock, msg }) {
    const jid  = msg.key.remoteJid;
    const now  = new Date();
    const rows = cities.map(c => {
        const t = now.toLocaleTimeString('en-US', { timeZone: c.tz, hour: '2-digit', minute: '2-digit', hour12: true });
        return `█  ${c.name}  ${t}`;
    }).join('\n');

    return sock.sendMessage(jid, {
        text:
`${BORDER}

${BOX}
█  🌍 𝐖𝐨𝐫𝐥𝐝 𝐂𝐥𝐨𝐜𝐤  █
${BOX}
${rows}
${BOX}`
    }, { quoted: msg });
};
