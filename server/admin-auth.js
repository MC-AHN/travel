import { createHash, randomBytes, scrypt as nodeScrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import cookie from 'cookie';

const scrypt = promisify(nodeScrypt);
export const adminCookieName = 'safar_admin_session';
export const adminSessionLifetimeSeconds = 12 * 60 * 60;

export function hashSessionToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export async function hashAdminPassword(password) {
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new Error('Admin password must contain 12 to 128 characters.');
  }
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export async function verifyAdminPassword(password, encodedHash) {
  if (typeof password !== 'string' || typeof encodedHash !== 'string') return false;
  const [algorithm, saltHex, derivedHex, extra] = encodedHash.split('$');
  if (
    algorithm !== 'scrypt' ||
    !/^[a-f0-9]{32}$/i.test(saltHex ?? '') ||
    !/^[a-f0-9]{128}$/i.test(derivedHex ?? '') ||
    extra !== undefined
  ) return false;

  const expected = Buffer.from(derivedHex, 'hex');
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(expected, actual);
}

export function createAdminAuth(pool, { secureCookies = process.env.NODE_ENV === 'production' } = {}) {
  const cookieOptions = {
    httpOnly: true,
    maxAge: adminSessionLifetimeSeconds,
    path: '/api/admin',
    sameSite: 'strict',
    secure: secureCookies
  };

  const clearAdminCookie = response => {
    response.appendHeader('Set-Cookie', cookie.serialize(adminCookieName, '', {
      ...cookieOptions,
      maxAge: 0
    }));
  };

  const requireAdmin = async (request, response, next) => {
    const token = cookie.parse(request.headers.cookie ?? '')[adminCookieName];
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      response.status(401).json({ error: 'Silakan login sebagai admin.' });
      return;
    }

    const [rows] = await pool.execute(
      `SELECT admin_users.id, admin_users.username
       FROM admin_sessions
       JOIN admin_users ON admin_users.id = admin_sessions.admin_user_id
       WHERE admin_sessions.token_hash = ? AND admin_sessions.expires_at > UTC_TIMESTAMP()
         AND admin_users.is_active = 1
       LIMIT 1`,
      [hashSessionToken(token)]
    );
    if (!rows[0]) {
      clearAdminCookie(response);
      response.status(401).json({ error: 'Sesi admin sudah berakhir. Silakan login kembali.' });
      return;
    }

    request.admin = rows[0];
    next();
  };

  return { clearAdminCookie, cookieOptions, requireAdmin };
}
