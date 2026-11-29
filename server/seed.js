import 'dotenv/config';
import mysql from 'mysql2/promise';
import { defaultPackages, defaultSiteContent } from '../src/cms/defaultContent.js';

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 2,
  timezone: 'Z'
});

try {
  await pool.execute(
    `INSERT IGNORE INTO site_content (id, content_json, updated_at)
     VALUES (1, ?, UTC_TIMESTAMP())`,
    [JSON.stringify(defaultSiteContent)]
  );

  for (const [index, packageItem] of defaultPackages.entries()) {
    const packageKey = `package-${packageItem.id}`;
    await pool.execute(
      `INSERT IGNORE INTO site_packages (id, package_key, content_json, is_active, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [packageItem.id, packageKey, JSON.stringify(packageItem), index]
    );
  }
  console.log('Default site content and packages are ready.');
} finally {
  await pool.end();
}
