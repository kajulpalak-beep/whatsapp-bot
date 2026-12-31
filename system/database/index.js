const { Sequelize } = require('sequelize');
const { resolve } = require('path');
const { database } = global.config;

const dialect = Object.keys(database)[0];
const storage = resolve(__dirname, '../..', database[dialect].storage);

module.exports.sequelize = new Sequelize({
    dialect,
    storage,
    // FIX (SQLITE_BUSY): SQLite SINGLE writer hai — 90 pool connections
    // aapas me lock kar lete the ("database is locked" errors boot pe
    // messages ki bhaad me aate the). Ek hi connection sab serialize
    // karti hai, chhote bot ke liye speed bilkul theek hai.
    pool: { max: 1, min: 0, acquire: 30000, idle: 10000 },
    retry: { max: 5, match: ['SQLITE_BUSY', 'SQLITE_LOCKED'] },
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
