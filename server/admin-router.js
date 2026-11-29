import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import cookie from 'cookie';
import express from 'express';
import {
  adminCookieName,
  adminSessionLifetimeSeconds,
  createAdminAuth,
  hashSessionToken,
  verifyAdminPassword
} from './admin-auth.js';
import {
  isValidDriveFileUrl,
  parseJsonValue,
  validatePackageContent,
  validateSiteContent
} from './admin-validation.js';
import { defaultPackages, defaultSiteContent } from '../src/cms/defaultContent.js';

const paymentStatuses = new Set(['unpaid', 'paid', 'cancelled']);
const uploadTypes = new Map([
  ['image/jpeg', { extension: 'jpg', signature: bytes => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff }],
  ['image/png', { extension: 'png', signature: bytes => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) }],
  ['image/webp', { extension: 'webp', signature: bytes => bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' }],
  ['video/mp4', { extension: 'mp4', signature: bytes => bytes.toString('ascii', 4, 8) === 'ftyp' }],
  ['audio/mpeg', {
    extension: 'mp3',
    signature: bytes => bytes.subarray(0, 3).toString('ascii') === 'ID3'
      || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  }]
]);
const maximumImageBytes = 15 * 1024 * 1024;
const maximumVideoBytes = 150 * 1024 * 1024;

function parsePackage(row) {
  return {
    ...parseJsonValue(row.content_json),
    id: Number(row.id),
    isActive: Number(row.is_active) === 1,
    sortOrder: Number(row.sort_order)
  };
}

function normalizePhone(value) {
  const phone = value.replace(/[^\d+]/g, '');
  return /^\+?\d{8,15}$/.test(phone) ? phone : null;
}

function csvCell(value) {
  const text = String(value ?? '');
  const safeText = /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

function isSameOrigin(request) {
  const origin = request.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === request.get('host');
  } catch {
    return false;
  }
}

function createLoginRateLimiter() {
  const attempts = new Map();
  return (request, response, next) => {
    const now = Date.now();
    const ip = request.ip ?? 'unknown';
    const current = attempts.get(ip);
    if (!current || now - current.startedAt > 60_000) {
      if (attempts.size >= 5000) attempts.delete(attempts.keys().next().value);
      attempts.set(ip, { startedAt: now, count: 1 });
      next();
      return;
    }
    if (current.count >= 8) {
      response.status(429).json({ error: 'Terlalu banyak percobaan login. Tunggu satu menit lalu coba lagi.' });
      return;
    }
    current.count += 1;
    next();
  };
}

export function createAdminRouter({ pool, mediaDirectory, secureCookies }) {
  const router = express.Router();
  const { clearAdminCookie, cookieOptions, requireAdmin } = createAdminAuth(pool, { secureCookies });

  router.post('/login', createLoginRateLimiter(), async (request, response) => {
    if (!isSameOrigin(request)) {
      response.status(403).json({ error: 'Permintaan login tidak berasal dari situs ini.' });
      return;
    }
    const username = typeof request.body?.username === 'string' ? request.body.username.trim() : '';
    const password = typeof request.body?.password === 'string' ? request.body.password : '';
    if (!username || !password || password.length > 128) {
      response.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    const [rows] = await pool.execute(
      `SELECT id, username, password_hash
       FROM admin_users
       WHERE username = ? AND is_active = 1
       LIMIT 1`,
      [username]
    );
    const admin = rows[0];
    if (!admin || !(await verifyAdminPassword(password, admin.password_hash))) {
      response.status(401).json({ error: 'Username atau password salah.' });
      return;
    }

    const token = randomBytes(32).toString('base64url');
    await pool.execute(
      `INSERT INTO admin_sessions (token_hash, admin_user_id, created_at, expires_at)
       VALUES (?, ?, UTC_TIMESTAMP(), DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND))`,
      [hashSessionToken(token), admin.id, adminSessionLifetimeSeconds]
    );
    await pool.execute(
      'UPDATE admin_users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?',
      [admin.id]
    );
    response.appendHeader('Set-Cookie', cookie.serialize(adminCookieName, token, cookieOptions));
    response.json({ admin: { username: admin.username } });
  });

  router.get('/session', requireAdmin, (request, response) => {
    response.json({ admin: { username: request.admin.username } });
  });

  router.post('/logout', async (request, response) => {
    if (!isSameOrigin(request)) {
      response.status(403).json({ error: 'Permintaan logout tidak berasal dari situs ini.' });
      return;
    }
    const token = cookie.parse(request.headers.cookie ?? '')[adminCookieName];
    if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
      await pool.execute('DELETE FROM admin_sessions WHERE token_hash = ?', [hashSessionToken(token)]);
    }
    clearAdminCookie(response);
    response.sendStatus(204);
  });

  router.use(requireAdmin);

  router.get('/registrations/export.csv', async (request, response) => {
    const [rows] = await pool.execute(
      `SELECT registration_code, registrant_name, phone, package_name, departure, travelers,
              unit_price_idr, submitted_amount_idr, payment_status, created_at, paid_at, proof_drive_url
       FROM registration_drafts
       WHERE status = 'submitted'
       ORDER BY created_at DESC`
    );
    const headers = [
      'Kode pendaftaran', 'Nama', 'WhatsApp', 'Paket', 'Keberangkatan', 'Jumlah jamaah',
      'Harga per jamaah (IDR)', 'Total (IDR)', 'Status pembayaran', 'Tanggal daftar',
      'Tanggal lunas', 'Bukti Drive'
    ];
    const lines = rows.map(row => [
      row.registration_code, row.registrant_name, row.phone, row.package_name, row.departure,
      row.travelers, row.unit_price_idr, row.submitted_amount_idr, row.payment_status,
      row.created_at, row.paid_at, row.proof_drive_url
    ].map(csvCell).join(','));
    const csv = `\uFEFF${[headers.map(csvCell).join(','), ...lines].join('\r\n')}`;
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="pendaftaran.csv"');
    response.send(csv);
  });

  router.get('/registrations', async (request, response) => {
    const query = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 100) : '';
    const status = typeof request.query.status === 'string' ? request.query.status : '';
    const page = Math.max(1, Math.min(100_000, Number.parseInt(request.query.page, 10) || 1));
    const pageSize = 25;
    const where = ["status = 'submitted'"];
    const values = [];
    if (paymentStatuses.has(status)) {
      where.push('payment_status = ?');
      values.push(status);
    }
    if (query) {
      where.push('(registration_code LIKE ? OR registrant_name LIKE ? OR phone LIKE ? OR package_name LIKE ?)');
      values.push(...Array(4).fill(`%${query}%`));
    }
    const whereSql = where.join(' AND ');
    const [[countRows], [rows]] = await Promise.all([
      pool.execute(`SELECT COUNT(*) AS total FROM registration_drafts WHERE ${whereSql}`, values),
      pool.execute(
        `SELECT id, registration_code, registrant_name, phone, package_name, departure, travelers,
                submitted_amount_idr, payment_status, created_at, paid_at, proof_drive_url
         FROM registration_drafts
         WHERE ${whereSql}
         ORDER BY created_at DESC
         LIMIT ? OFFSET ?`,
        [...values, pageSize, (page - 1) * pageSize]
      )
    ]);
    response.json({ registrations: rows, page, pageSize, total: Number(countRows[0].total) });
  });

  router.get('/registrations/:id/history', async (request, response) => {
    const [rows] = await pool.execute(
      `SELECT previous_status, new_status, proof_drive_url, created_at
       FROM registration_status_history
       WHERE registration_id = ?
       ORDER BY created_at DESC`,
      [request.params.id]
    );
    response.json({ history: rows });
  });

  router.get('/registrations/:id', async (request, response) => {
    const [rows] = await pool.execute(
      `SELECT id, registration_code, package_id, package_name, departure, duration, unit_price_idr,
              travelers, registrant_name, phone, note, submitted_amount_idr, payment_status,
              proof_drive_url, created_at, updated_at, paid_at
       FROM registration_drafts
       WHERE id = ? AND status = 'submitted'
       LIMIT 1`,
      [request.params.id]
    );
    if (!rows[0]) {
      response.status(404).json({ error: 'Pendaftaran tidak ditemukan.' });
      return;
    }
    response.json({ registration: rows[0] });
  });

  router.put('/registrations/:id', async (request, response) => {
    const [rows] = await pool.execute(
      `SELECT id, package_id, travelers, unit_price_idr, payment_status
       FROM registration_drafts
       WHERE id = ? AND status = 'submitted'
       LIMIT 1`,
      [request.params.id]
    );
    const current = rows[0];
    if (!current) {
      response.status(404).json({ error: 'Pendaftaran tidak ditemukan.' });
      return;
    }

    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : '';
    const phone = typeof request.body?.phone === 'string' ? normalizePhone(request.body.phone.trim()) : null;
    const note = typeof request.body?.note === 'string' ? request.body.note.trim() : '';
    const travelers = Number(request.body?.travelers);
    const packageId = Number(request.body?.packageId);
    if (!name || name.length > 150 || !phone || note.length > 2000 ||
      !Number.isSafeInteger(travelers) || travelers < 1 || travelers > 100) {
      response.status(400).json({ error: 'Nama, nomor WhatsApp, jumlah jamaah, atau catatan tidak valid.' });
      return;
    }

    let packageItem = null;
    if (Number.isSafeInteger(packageId) && packageId > 0) {
      const [packageRows] = await pool.execute(
        'SELECT id, content_json FROM site_packages WHERE id = ? AND is_active = 1 LIMIT 1',
        [packageId]
      );
      if (packageRows[0]) packageItem = parsePackage(packageRows[0]);
    }
    if (!packageItem) {
      response.status(400).json({ error: 'Pilih paket aktif yang tersedia.' });
      return;
    }
    const unitPriceIdr = Number(String(packageItem.price ?? '').replace(/\D/g, ''));
    const amount = unitPriceIdr * travelers;
    if (!Number.isSafeInteger(unitPriceIdr) || !Number.isSafeInteger(amount) || amount > 999_999_999_999) {
      response.status(400).json({ error: 'Total harga pendaftaran tidak valid.' });
      return;
    }
    if (current.payment_status === 'paid' &&
      (Number(current.package_id) !== packageId || Number(current.travelers) !== travelers)) {
      response.status(409).json({ error: 'Paket atau jumlah jamaah tidak dapat diubah setelah pembayaran ditandai lunas.' });
      return;
    }

    await pool.execute(
      `UPDATE registration_drafts
       SET package_id = ?, package_name = ?, departure = ?, duration = ?, unit_price_idr = ?,
           travelers = ?, registrant_name = ?, phone = ?, note = ?, submitted_amount_idr = ?,
           updated_at = UTC_TIMESTAMP()
       WHERE id = ? AND status = 'submitted'`,
      [
        packageId,
        packageItem.title,
        packageItem.departure,
        packageItem.duration ?? '',
        unitPriceIdr,
        travelers,
        name,
        phone,
        note || null,
        amount,
        request.params.id
      ]
    );
    response.json({ message: 'Data pendaftaran diperbarui.' });
  });

  router.patch('/registrations/:id/payment-status', async (request, response) => {
    const status = request.body?.status;
    const proofUrl = typeof request.body?.proofDriveUrl === 'string' ? request.body.proofDriveUrl.trim() : '';
    if (!paymentStatuses.has(status)) {
      response.status(400).json({ error: 'Status pembayaran tidak valid.' });
      return;
    }
    if (status === 'paid' && !isValidDriveFileUrl(proofUrl)) {
      response.status(400).json({ error: 'Link bukti transfer Google Drive yang valid wajib diisi sebelum status menjadi Lunas.' });
      return;
    }
    if (proofUrl && !isValidDriveFileUrl(proofUrl)) {
      response.status(400).json({ error: 'Link bukti harus berasal dari file Google Drive/Docs yang aman.' });
      return;
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        `SELECT payment_status, proof_drive_url
         FROM registration_drafts
         WHERE id = ? AND status = 'submitted'
         FOR UPDATE`,
        [request.params.id]
      );
      const current = rows[0];
      if (!current) {
        await connection.rollback();
        response.status(404).json({ error: 'Pendaftaran tidak ditemukan.' });
        return;
      }
      if (current.payment_status === status && current.proof_drive_url === (proofUrl || null)) {
        await connection.commit();
        response.json({ message: 'Status pembayaran tidak berubah.' });
        return;
      }

      await connection.execute(
        `UPDATE registration_drafts
             SET payment_status = ?, proof_drive_url = ?,
                 paid_at = IF(? = 'paid', COALESCE(paid_at, UTC_TIMESTAMP()), NULL),
                 updated_by_admin_id = ?,
             updated_at = UTC_TIMESTAMP()
         WHERE id = ? AND status = 'submitted'`,
        [
          status,
          proofUrl || null,
              status,
          request.admin.id,
          request.params.id
        ]
      );
      await connection.execute(
        `INSERT INTO registration_status_history
         (id, registration_id, admin_user_id, previous_status, new_status, proof_drive_url, created_at)
         VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
        [randomUUID(), request.params.id, request.admin.id, current.payment_status, status, proofUrl || null]
      );
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
    response.json({ message: 'Status pembayaran diperbarui.' });
  });

  router.get('/packages', async (_request, response) => {
    const [rows] = await pool.execute(
      'SELECT id, package_key, content_json, is_active, sort_order FROM site_packages ORDER BY sort_order, id'
    );
    response.json({ packages: rows.map(parsePackage) });
  });

  router.post('/packages', async (request, response) => {
    const validation = validatePackageContent(request.body?.package);
    if (validation.error) {
      response.status(400).json({ error: validation.error });
      return;
    }
    const packageItem = validation.value;
    const packageKey = `${packageItem.category.toLowerCase()}-${randomBytes(6).toString('hex')}`;
    const isActive = request.body?.isActive !== false;
    const sortOrder = Number(request.body?.sortOrder ?? 0);
    if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 100_000) {
      response.status(400).json({ error: 'Urutan paket harus berupa bilangan bulat antara 0 dan 100.000.' });
      return;
    }
    const [result] = await pool.execute(
      `INSERT INTO site_packages (package_key, content_json, is_active, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [packageKey, JSON.stringify(packageItem), isActive ? 1 : 0, sortOrder]
    );
    response.status(201).json({
      package: { ...packageItem, id: result.insertId, packageKey, isActive, sortOrder }
    });
  });

  router.put('/packages/:id', async (request, response) => {
    const id = Number(request.params.id);
    const validation = validatePackageContent(request.body?.package);
    if (!Number.isSafeInteger(id) || id < 1 || validation.error) {
      response.status(400).json({ error: validation.error || 'ID paket tidak valid.' });
      return;
    }
    const sortOrder = Number(request.body?.sortOrder ?? 0);
    if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 100_000) {
      response.status(400).json({ error: 'Urutan paket harus berupa bilangan bulat antara 0 dan 100.000.' });
      return;
    }
    const [result] = await pool.execute(
      `UPDATE site_packages
       SET content_json = ?, is_active = ?, sort_order = ?, updated_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [
        JSON.stringify(validation.value),
        request.body?.isActive === false ? 0 : 1,
        sortOrder,
        id
      ]
    );
    if (result.affectedRows !== 1) {
      response.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    response.json({
      package: {
        ...validation.value,
        id,
        isActive: request.body?.isActive !== false,
        sortOrder
      }
    });
  });

  router.delete('/packages/:id', async (request, response) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      response.status(400).json({ error: 'ID paket tidak valid.' });
      return;
    }
    const [result] = await pool.execute(
      'UPDATE site_packages SET is_active = 0, updated_at = UTC_TIMESTAMP() WHERE id = ?',
      [id]
    );
    if (result.affectedRows !== 1) {
      response.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    response.sendStatus(204);
  });

  router.get('/content', async (_request, response) => {
    const [rows] = await pool.execute('SELECT content_json FROM site_content WHERE id = 1 LIMIT 1');
    response.json({ content: rows[0] ? parseJsonValue(rows[0].content_json) : defaultSiteContent });
  });

  router.put('/content', async (request, response) => {
    const validation = validateSiteContent(request.body?.content);
    if (validation.error) {
      response.status(400).json({ error: validation.error });
      return;
    }
    await pool.execute(
      `INSERT INTO site_content (id, content_json, updated_by_admin_id, updated_at)
       VALUES (1, ?, ?, UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE content_json = VALUES(content_json),
         updated_by_admin_id = VALUES(updated_by_admin_id), updated_at = UTC_TIMESTAMP()`,
      [JSON.stringify(validation.value), request.admin.id]
    );
    response.json({ message: 'Konten situs disimpan.' });
  });

  router.put('/media', express.raw({ type: '*/*', limit: `${maximumVideoBytes}b` }), async (request, response) => {
    const mimeType = request.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
    const uploadType = uploadTypes.get(mimeType);
    const file = request.body;
    const maxBytes = mimeType?.startsWith('video/') ? maximumVideoBytes : maximumImageBytes;
    if (!uploadType || !Buffer.isBuffer(file) || file.length === 0 || file.length > maxBytes) {
      response.status(400).json({ error: 'Format atau ukuran file tidak didukung. Maksimum foto 15 MB dan video 150 MB.' });
      return;
    }
    if (!uploadType.signature(file)) {
      response.status(400).json({ error: 'Isi file tidak sesuai dengan format yang dikirim.' });
      return;
    }

    const id = randomUUID();
    const storedName = `${id}.${uploadType.extension}`;
    const publicUrl = `/api/uploads/${storedName}`;
    const suppliedName = request.get('x-file-name') ?? `media.${uploadType.extension}`;
    const originalName = path.basename(suppliedName).replace(/[^\w .()-]/g, '_').slice(0, 255);
    await mkdir(mediaDirectory, { recursive: true });
    const filePath = path.join(mediaDirectory, storedName);
    await writeFile(filePath, file, { flag: 'wx', mode: 0o644 });
    try {
      await pool.execute(
        `INSERT INTO site_media
         (id, stored_name, original_name, mime_type, byte_size, public_url, uploaded_by_admin_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
        [id, storedName, originalName || `media.${uploadType.extension}`, mimeType, file.length, publicUrl, request.admin.id]
      );
    } catch (error) {
      await unlink(filePath);
      throw error;
    }
    response.status(201).json({
      media: { id, originalName, mimeType, byteSize: file.length, url: publicUrl }
    });
  });

  return router;
}

export async function readPublicSiteData(pool) {
  let contentRows;
  let packageRows;
  try {
    [[contentRows], [packageRows]] = await Promise.all([
      pool.execute('SELECT content_json FROM site_content WHERE id = 1 LIMIT 1'),
      pool.execute('SELECT id, content_json, is_active, sort_order FROM site_packages ORDER BY sort_order, id')
    ]);
  } catch (error) {
    if (error?.code !== 'ER_NO_SUCH_TABLE') throw error;
    return {
      content: defaultSiteContent,
      packages: defaultPackages.map((item, index) => ({ ...item, isActive: true, sortOrder: index }))
    };
  }
  return {
    content: contentRows[0] ? parseJsonValue(contentRows[0].content_json) : defaultSiteContent,
    packages: packageRows.length > 0
      ? packageRows.filter(row => Number(row.is_active) === 1).map(parsePackage)
      : defaultPackages.map((item, index) => ({ ...item, isActive: true, sortOrder: index }))
  };
}
