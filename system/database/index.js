const { Sequelize } = require('sequelize');
const { resolve } = require('path');
const { database } = global.config;

const dialect = Object.keys(database)[0];
const storage = resolve(__dirname, '../..', database[dialect].storage);

module.exports.sequelize = new Sequelize({
    dialect,
    storage,
    pool: { max: 90, min: 0, acquire: 90000, idle: 50000 },
    logging: false,
    transactionType: 'IMMEDIATE',
    define: {
        underscored: false,
        freezeTableName: true,
        charset: 'utf8',
        timestamps: true
    },
    sync: { force: false }
});

module.exports.Sequelize = Sequelize;
