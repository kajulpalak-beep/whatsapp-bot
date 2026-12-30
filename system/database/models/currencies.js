module.exports = function({ sequelize, Sequelize }) {
    return sequelize.define('Currencies', {
        num: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        userID: { type: Sequelize.STRING, unique: true },
        money: { type: Sequelize.BIGINT, defaultValue: 0 },
        exp: { type: Sequelize.BIGINT, defaultValue: 0 },
        data: { type: Sequelize.JSON }
    });
};
