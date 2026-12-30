module.exports = function({ sequelize, Sequelize }) {
    return sequelize.define('Threads', {
        num: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        threadID: { type: Sequelize.STRING, unique: true },
        threadInfo: { type: Sequelize.JSON },
        data: { type: Sequelize.JSON }
    });
};
