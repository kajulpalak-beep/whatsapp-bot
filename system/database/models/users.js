module.exports = function({ sequelize, Sequelize }) {
    return sequelize.define('Users', {
        num: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        userID: { type: Sequelize.STRING, unique: true },
        name: { type: Sequelize.STRING },
        data: { type: Sequelize.JSON }
    });
};
