module.exports = function({ models }) {
    const Currencies = models.use('Currencies');

    async function getAll(...data) {
        let where, attributes;
        for (const i of data) {
            if (Array.isArray(i)) attributes = i;
            else where = i;
        }
        return (await Currencies.findAll({ where, attributes })).map(e => e.get({ plain: true }));
    }

    async function getData(userID) {
        const data = await Currencies.findOne({ where: { userID } });
        return data ? data.get({ plain: true }) : false;
    }

    async function setData(userID, options = {}) {
        (await Currencies.findOne({ where: { userID } })).update(options);
        return true;
    }

    async function delData(userID) {
        (await Currencies.findOne({ where: { userID } })).destroy();
        return true;
    }

    async function createData(userID, defaults = {}) {
        await Currencies.findOrCreate({ where: { userID }, defaults });
        return true;
    }

    async function increaseMoney(userID, money) {
        const balance = (await getData(userID)).money;
        await setData(userID, { money: balance + money });
        return true;
    }

    async function decreaseMoney(userID, money) {
        const balance = (await getData(userID)).money;
        if (balance < money) return false;
        await setData(userID, { money: balance - money });
        return true;
    }

    return { getAll, getData, setData, delData, createData, increaseMoney, decreaseMoney };
};
