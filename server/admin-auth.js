import { randomBytes, scrypt as nodeScrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import cookie from 'cookie';
import { jwtVerify, SignJWT } from 'jose';

const scrypt = promisify(nodeScrypt);
export const adminCookieName = 'safar_admin_session';
export const adminSessionLifetimeSeconds = 12 * 60 * 60;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getJwtSecret(secret) {
  if (typeof secret !== 'string' || secret.length < 32) {
    throw new Error('SUPABASE_SECRET_KEY must contain at least 32 characters to sign admin tokens.');
  }
  return new TextEncoder().encode(secret);
}

export async function createAdminToken(admin, secret, now = new Date()) {
  const expiresAt = new Date(now.getTime() + adminSessionLifetimeSeconds * 1000);
  const token = await new SignJWT({ username: admin.username })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(admin.id)
    .setIssuedAt(Math.floor(now.getTime() / 1000))
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .setJti(randomBytes(16).toString('base64url'))
    .sign(getJwtSecret(secret));
  return { token, expiresAt };
}

export async function verifyAdminToken(token, secret) {
  const { payload } = await jwtVerify(token, getJwtSecret(secret), {
    algorithms: ['HS256'],
    maxTokenAge: adminSessionLifetimeSeconds
  });
  if (
    typeof payload.sub !== 'string' ||
    !uuidPattern.test(payload.sub) ||
    typeof payload.username !== 'string' ||
    typeof payload.exp !== 'number'
  ) {
    throw new Error('Invalid admin token claims.');
  }
  return payload;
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

export function createAdminAuth(supabase, {
  secureCookies = process.env.NODE_ENV === 'production',
  jwtSecret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
} = {}) {
  const secret = getJwtSecret(jwtSecret);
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
    if (!token || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
      response.status(401).json({ error: 'Silakan login sebagai admin.' });
      return;
    }

    let payload;
    try {
      payload = await verifyAdminToken(token, jwtSecret);
    } catch {
      clearAdminCookie(response);
      response.status(401).json({ error: 'Sesi admin sudah berakhir. Silakan login kembali.' });
      return;
    }

    const { data: admin, error: adminError } = await supabase
      .from('admin_users')
      .select('id, username')
      .eq('id', payload.sub)
      .eq('is_active', true)
      .eq('admin_token', token)
      .gt('admin_token_expires_at', new Date().toISOString())
      .maybeSingle();
    if (adminError) throw adminError;
    if (!admin) {
      clearAdminCookie(response);
      response.status(401).json({ error: 'Akun admin tidak aktif. Silakan hubungi pengelola.' });
      return;
    }

    request.admin = admin;
    await next();
  };

  return { clearAdminCookie, cookieOptions, requireAdmin };
}
