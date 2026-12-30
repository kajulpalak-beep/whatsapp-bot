module.exports.config = {
    name: 'leave',
    version: '1.1',
    description: 'Farewell message when member leaves'
};

module.exports.run = async function({ sock, event }) {
    try {
        const { id: groupJid, participants, action } = event;
        if (action !== 'remove') return;

        for (const jid of participants) {
            const phone = jid.split('@')[0];
            await sock.sendMessage(groupJid, {
                text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  👋 𝐅𝐚𝐫𝐞𝐰𝐞𝐥𝐥!  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  @${phone} has left the group. Goodbye! 😢
█▬▬▬▬▬▬▬▬▬▬▬▬█`,
                mentions: [jid]
            });
        }
    } catch {}
};
