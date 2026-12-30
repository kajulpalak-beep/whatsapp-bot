module.exports = function({ models, sock }) {
    const Threads = models.use('Threads');

    async function getInfo(jid) {
        try {
            if (jid && jid.endsWith('@g.us')) {
                return await sock.groupMetadata(jid);
            }
            return null;
        } catch { return null; }
    }

    async function getAll(...data) {
        let where, attributes;
        for (const i of data) {
            if (Array.isArray(i)) attributes = i;
            else where = i;
        }
        return (await Threads.findAll({ where, attributes })).map(e => e.get({ plain: true }));
    }

    async function getData(threadID) {
        const data = await Threads.findOne({ where: { threadID } });
        return data ? data.get({ plain: true }) : false;
    }

    async function setData(threadID, options = {}) {
        try {
            (await Threads.findOne({ where: { threadID } })).update(options);
            return true;
        } catch {
            return createData(threadID, options);
        }
    }

    async function delData(threadID) {
        (await Threads.findOne({ where: { threadID } })).destroy();
        return true;
    }

    async function createData(threadID, defaults = {}) {
        await Threads.findOrCreate({ where: { threadID }, defaults });
        return true;
    }

    return { getInfo, getAll, getData, setData, delData, createData };
};
