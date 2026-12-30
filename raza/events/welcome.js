module.exports.config = {
    name: 'welcome',
    version: '1.1',
    description: 'Welcome new group members'
};

module.exports.run = async function({ sock, event }) {
    try {
        const { id: groupJid, participants, action } = event;
        if (action !== 'add') return;

        for (const jid of participants) {
            const phone = jid.split('@')[0];
            await sock.sendMessage(groupJid, {
                text:
`█▬▬ஜ۩۞۩ஜ▬▬▬█

█▬▬▬▬▬▬▬▬▬▬▬▬█
█  👋 𝐖𝐞𝐥𝐜𝐨𝐦𝐞!  █
█▬▬▬▬▬▬▬▬▬▬▬▬█
█  @${phone} has joined the group! 🎉
█  Enjoy with DeadlyDev MD Bot.
█▬▬▬▬▬▬▬▬▬▬▬▬█`,
                mentions: [jid]
            });
        }
    } catch {}
};
