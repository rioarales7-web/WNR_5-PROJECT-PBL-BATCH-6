import 'dotenv/config';
import mysql from 'mysql2/promise';
import { migrasi } from './migrasi-skema.mjs';

const terapkan = process.argv.includes('--terapkan');
const pakaiTls = process.env.DB_SSL === 'true';
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'agro_maritim',
  ssl: pakaiTls ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined,
});
console.log(`Database: ${process.env.DB_NAME} di ${process.env.DB_HOST}${pakaiTls ? ' (TLS)' : ''}${terapkan ? '' : '  (mode rencana)'}`);
try {
  await migrasi(async (sql, params = []) => (await pool.query(sql, params))[0], terapkan);
} catch (err) {
  console.error('GAGAL:', err.code || '', err.sqlMessage || err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
