/**
 * src/utils/db.js
 * ─────────────────────────────────────────────────────────────────────────────
 * mysql2/promise connection pool — the Prisma replacement.
 *
 * Usage in controllers:
 *   const db = require('../utils/db');
 *
 *   // Single query
 *   const [rows] = await db.query('SELECT * FROM properties WHERE id = ?', [id]);
 *
 *   // Transaction
 *   const conn = await db.getConnection();
 *   try {
 *     await conn.beginTransaction();
 *     await conn.query('INSERT INTO ...', [...]);
 *     await conn.query('UPDATE ...', [...]);
 *     await conn.commit();
 *   } catch (err) {
 *     await conn.rollback();
 *     throw err;
 *   } finally {
 *     conn.release();
 *   }
 */

const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host:               process.env.DB_HOST     || 'localhost',
  port:               parseInt(process.env.DB_PORT || '3306'),
  user:               process.env.DB_USER     || 'root',
  password:           process.env.DB_PASSWORD || '',
  database:           process.env.DB_NAME     || 'property_db',
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
  timezone:           '+00:00',       // store all dates as UTC
  decimalNumbers:     true,           // return DECIMAL columns as JS numbers, not strings
  dateStrings:        false,          // return DATE/DATETIME as JS Date objects
});

// Test connectivity on startup
pool.getConnection()
  .then((conn) => {
    console.log('[DB] ✅ MySQL connected');
    conn.release();
  })
  .catch((err) => {
    console.error('[DB] ❌ MySQL connection failed:', err.message);
    process.exit(1);   // fatal — can't run without a database
  });

module.exports = pool;