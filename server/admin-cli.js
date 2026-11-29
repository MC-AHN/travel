import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import mysql from 'mysql2/promise';
import { hashAdminPassword } from './admin-auth.js';

function readHidden(label) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    return Promise.reject(new Error('Run this command in an interactive terminal.'));
  }

  return new Promise((resolve, reject) => {
    const input = process.stdin;
    let value = '';
    const cleanup = () => {
      input.off('data', onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write('\n');
    };
    const onData = chunk => {
      for (const character of chunk.toString('utf8')) {
        if (character === '\u0003') {
          cleanup();
          reject(new Error('Admin setup cancelled.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          cleanup();
          resolve(value);
          return;
        }
        if (character === '\u007f' || character === '\b') {
          value = value.slice(0, -1);
        } else {
          value += character;
        }
      }
    };
    process.stdout.write(label);
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

const action = process.argv[2];
if (!['create', 'reset'].includes(action)) {
  throw new Error('Usage: node server/admin-cli.js <create|reset>');
}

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
  let username = (process.argv[3] ?? '').trim();
  if (!username) {
    const prompt = createInterface({ input: stdin, output: stdout });
    username = (await prompt.question('Admin username: ')).trim();
    prompt.close();
  }
  if (!/^[A-Za-z0-9._-]{3,80}$/.test(username)) {
    throw new Error('Username must be 3 to 80 letters, numbers, dots, underscores, or hyphens.');
  }

  const password = await readHidden('New password (12–128 characters): ');
  const confirmation = await readHidden('Confirm password: ');
  if (password !== confirmation) throw new Error('The passwords do not match.');
  const passwordHash = await hashAdminPassword(password);

  if (action === 'create') {
    const [[count]] = await pool.query('SELECT COUNT(*) AS count FROM admin_users');
    if (Number(count.count) > 0) throw new Error('An admin account already exists; use the reset action instead.');
    await pool.execute(
      `INSERT INTO admin_users (id, username, password_hash, created_at, updated_at)
       VALUES (?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [randomUUID(), username, passwordHash]
    );
    console.log('Admin account created.');
  } else {
    const [result] = await pool.execute(
      `UPDATE admin_users SET password_hash = ?, updated_at = UTC_TIMESTAMP()
       WHERE username = ? AND is_active = 1`,
      [passwordHash, username]
    );
    if (result.affectedRows !== 1) throw new Error('Active admin account not found.');
    await pool.execute('DELETE FROM admin_sessions WHERE admin_user_id = (SELECT id FROM admin_users WHERE username = ?)', [username]);
    console.log('Admin password reset; active sessions were revoked.');
  }
} finally {
  await pool.end();
}
