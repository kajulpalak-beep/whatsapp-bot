module.exports = function({ models, sock }) {
    const Users = models.use('Users');

    async function getAll(...data) {
        let where, attributes;
        for (const i of data) {
            if (Array.isArray(i)) attributes = i;
            else where = i;
        }
        return (await Users.findAll({ where, attributes })).map(e => e.get({ plain: true }));
    }

    async function getData(userID) {
        const data = await Users.findOne({ where: { userID: String(userID) } });
        return data ? data.get({ plain: true }) : false;
    }

    async function setData(userID, options = {}) {
        try {
            const user = await Users.findOne({ where: { userID: String(userID) } });
            if (user) { await user.update(options); return true; }
            return createData(userID, options);
        } catch {
            return createData(userID, options);
        }
    }

    async function delData(userID) {
        const user = await Users.findOne({ where: { userID: String(userID) } });
        if (user) await user.destroy();
        return true;
    }

    async function createData(userID, defaults = {}) {
        await Users.findOrCreate({ where: { userID: String(userID) }, defaults });
        return true;
    }

    async function getNameUser(id) {
        try {
            if (global.data.userName.has(String(id))) return global.data.userName.get(String(id));
            return 'WA User';
        } catch { return 'WA User'; }
    }

    return { getAll, getData, setData, delData, createData, getNameUser };
};
