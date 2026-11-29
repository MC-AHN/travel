import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { createApp } from './app.js';
import { hashAdminPassword, verifyAdminPassword } from './admin-auth.js';

test('hashes admin passwords and verifies them without storing plaintext', async () => {
  const password = 'correct-horse-battery-42';
  const encodedHash = await hashAdminPassword(password);

  assert.match(encodedHash, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.notEqual(encodedHash, password);
  assert.equal(await verifyAdminPassword(password, encodedHash), true);
  assert.equal(await verifyAdminPassword('incorrect-password', encodedHash), false);
});

test('rejects admin passwords outside the configured length range', async () => {
  await assert.rejects(() => hashAdminPassword('short'), /12 to 128 characters/);
  await assert.rejects(() => hashAdminPassword('x'.repeat(129)), /12 to 128 characters/);
});

test('admin login creates an HttpOnly session that can be revoked by logout', async () => {
  const passwordHash = await hashAdminPassword('correct-horse-battery-42');
  const sessions = new Map();
  const admin = { id: '550e8400-e29b-41d4-a716-446655440000', username: 'site-admin', password_hash: passwordHash };
  const pool = {
    async query() {
      return [[{ health: 1 }]];
    },
    async execute(sql, params) {
      if (sql.includes('FROM admin_users') && sql.includes('password_hash')) {
        return [[params[0] === admin.username ? admin : undefined].filter(Boolean)];
      }
      if (sql.includes('INSERT INTO admin_sessions')) {
        sessions.set(params[0], { admin_user_id: params[1] });
        return [{ affectedRows: 1 }];
      }
      if (sql.includes('UPDATE admin_users SET last_login_at')) {
        return [{ affectedRows: 1 }];
      }
      if (sql.includes('FROM admin_sessions') && sql.includes('JOIN admin_users')) {
        const session = sessions.get(params[0]);
        return [[session ? { id: admin.id, username: admin.username } : undefined].filter(Boolean)];
      }
      if (sql.includes('DELETE FROM admin_sessions')) {
        sessions.delete(params[0]);
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Unexpected SQL in auth test: ${sql}`);
    }
  };
  const server = createServer(createApp({ pool, secureCookies: false }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const blockedLoginResponse = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://attacker.example' },
      body: JSON.stringify({ username: admin.username, password: 'correct-horse-battery-42' })
    });
    assert.equal(blockedLoginResponse.status, 403);

    const loginResponse = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ username: admin.username, password: 'correct-horse-battery-42' })
    });
    assert.equal(loginResponse.status, 200);
    const cookieHeader = loginResponse.headers.get('set-cookie');
    assert.match(cookieHeader, /HttpOnly/i);
    assert.match(cookieHeader, /SameSite=Strict/i);
    const sessionCookie = cookieHeader.split(';', 1)[0];

    const sessionResponse = await fetch(`${baseUrl}/api/admin/session`, {
      headers: { Cookie: sessionCookie }
    });
    assert.deepEqual(await sessionResponse.json(), { admin: { username: admin.username } });

    const logoutResponse = await fetch(`${baseUrl}/api/admin/logout`, {
      method: 'POST',
      headers: { Cookie: sessionCookie, Origin: baseUrl }
    });
    assert.equal(logoutResponse.status, 204);
    const expiredResponse = await fetch(`${baseUrl}/api/admin/session`, {
      headers: { Cookie: sessionCookie }
    });
    assert.equal(expiredResponse.status, 401);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
