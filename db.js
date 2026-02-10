// db.js
const mysql = require("mysql2/promise");

const pool = mysql.createPool({
  host: process.env.DB_HOST || "gateway01.ap-southeast-1.prod.aws.tidbcloud.com",
  port: Number(process.env.DB_PORT) || 4000,
  user: process.env.DB_USER || "3p54cy3yhiaUCy7.root",
  password: process.env.DB_PASSWORD || "7RJrhMOmQodifVDZ",
  database: process.env.DB_NAME || "reminder_db",
  ssl: {
    
    rejectUnauthorized: true,
  },

  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
});

module.exports = pool;
