import 'dotenv/config';
import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'forum',
  port: Number(process.env.DB_PORT) || 3306,
});

pool.getConnection()
  .then((conn) => { conn.release(); console.log('✅ Connected to MySQL'); })
  .catch((err) => console.error('❌ Connection failed:', err.message));

export default pool;
