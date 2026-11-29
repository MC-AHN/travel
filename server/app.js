import { createHash, randomBytes, randomUUID } from 'node:crypto';
import cookie from 'cookie';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { packages } from '../src/data.js';
import { createAdminRouter, readPublicSiteData } from './admin-router.js';
import { parseJsonValue } from './admin-validation.js';
import { defaultPackages, defaultSiteContent } from '../src/cms/defaultContent.js';

const draftCookieName = 'safar_registration_draft';
const draftLifetimeSeconds = 24 * 60 * 60;
const umrahPackages = packages.filter(item => item.category === 'Umrah');
const serverDirectory = fileURLToPath(new URL('.', import.meta.url));
const defaultMediaDirectory = path.join(serverDirectory, 'uploads');

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function setDraftCookie(response, token, maxAge = draftLifetimeSeconds, secure = false) {
  response.appendHeader('Set-Cookie', cookie.serialize(draftCookieName, token, {
    httpOnly: true,
    maxAge,
    path: '/',
    sameSite: 'lax',
    secure
  }));
}

function clearDraftCookie(response, secure = false) {
  response.appendHeader('Set-Cookie', cookie.serialize(draftCookieName, '', {
    httpOnly: true,
    maxAge: 0,
    path: '/',
    sameSite: 'lax',
    secure
  }));
}

function readDraftToken(request) {
  const token = cookie.parse(request.headers.cookie ?? '')[draftCookieName];
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

async function validateDraft(body, pool) {
  const packageId = Number(body?.packageId);
  let packageItem;
  try {
    const [rows] = await pool.execute(
      'SELECT content_json, is_active FROM site_packages WHERE id = ? LIMIT 1',
      [packageId]
    );
    if (rows.length > 0 && Number(rows[0].is_active) === 1) {
      packageItem = parseJsonValue(rows[0].content_json);
    } else if (rows.length === 0) {
      const [[countRows]] = await pool.execute('SELECT COUNT(*) AS total FROM site_packages');
      if (Number(countRows.total) === 0) {
        packageItem = defaultPackages.find(item => item.id === packageId);
      }
    }
  } catch (error) {
    if (error?.code !== 'ER_NO_SUCH_TABLE') throw error;
    packageItem = umrahPackages.find(item => item.id === packageId);
  }
  if (!packageItem) return { error: 'Pilih paket umrah yang tersedia.' };
  if (packageItem.category !== 'Umrah') return { error: 'Pilih paket umrah yang tersedia.' };

  const travelers = Number(body.travelers);
  if (!Number.isSafeInteger(travelers) || travelers < 1 || travelers > 2147483647) {
    return { error: 'Jumlah jamaah tidak valid.' };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const note = typeof body.note === 'string' ? body.note.trim() : '';

  if (name.length > 150) return { error: 'Nama maksimal 150 karakter.' };
  if (rawPhone.length > 30) return { error: 'Nomor WhatsApp tidak valid.' };
  if (note.length > 2000) return { error: 'Catatan maksimal 2.000 karakter.' };
  if ((name && !rawPhone) || (!name && rawPhone)) {
    return { error: 'Nama pendaftar dan nomor WhatsApp harus diisi bersama.' };
  }

  const phone = rawPhone ? rawPhone.replace(/[^\d+]/g, '') : '';
  if (phone && !/^\+?\d{8,15}$/.test(phone)) {
    return { error: 'Gunakan nomor WhatsApp dengan kode negara, misalnya +6281234567890.' };
  }

  const unitPriceIdr = Number(String(packageItem.price ?? '').replace(/\D/g, ''));
  if (!Number.isSafeInteger(unitPriceIdr) || unitPriceIdr < 1) {
    return { error: 'Harga paket belum dapat diproses.' };
  }

  return {
    value: {
      packageId,
      packageName: packageItem.title,
      departure: packageItem.departure,
      duration: packageItem.duration,
      unitPriceIdr,
      travelers,
      name: name || null,
      phone: phone || null,
      note: note || null
    }
  };
}

function toPublicDraft(row) {
  return {
    id: row.id,
    packageId: String(row.package_id),
    travelers: String(row.travelers),
    name: row.registrant_name ?? '',
    phone: row.phone ?? '',
    note: row.note ?? '',
    status: row.status,
    ...(row.status === 'submitted' ? {
      registrationCode: row.registration_code ?? row.invoice_number,
      amount: Number(row.submitted_amount_idr)
    } : {})
  };
}

export function createApp({
  pool,
  secureCookies = process.env.NODE_ENV === 'production',
  mediaDirectory = defaultMediaDirectory
}) {
  if (!pool) throw new Error('A database pool is required to create the registration API.');

  const app = express();
  app.disable('x-powered-by');
  app.use('/api/admin/content', express.json({ limit: '2mb' }));
  app.use(express.json({ limit: '16kb' }));
  let registrationCodeColumnExists = false;
  const hasRegistrationCodeColumn = async () => {
    if (registrationCodeColumnExists) return true;
    try {
      await pool.execute('SELECT registration_code FROM registration_drafts LIMIT 0');
      registrationCodeColumnExists = true;
      return true;
    } catch (error) {
      if (error?.code === 'ER_BAD_FIELD_ERROR') return false;
      throw error;
    }
  };

  app.get('/api/health', async (_request, response) => {
    await pool.query('SELECT 1');
    response.json({ status: 'ok' });
  });

  app.get('/api/public/site', async (_request, response) => {
    try {
      response.json(await readPublicSiteData(pool));
    } catch (error) {
      if (error?.code !== 'ER_NO_SUCH_TABLE') throw error;
      response.json({
        content: defaultSiteContent,
        packages: defaultPackages.map((item, index) => ({ ...item, isActive: true, sortOrder: index }))
      });
    }
  });

  app.get('/api/registrations/draft', async (request, response) => {
    const token = readDraftToken(request);
    if (!token) {
      response.sendStatus(204);
      return;
    }

    const registrationCodeColumnExists = await hasRegistrationCodeColumn();
    const registrationCodeField = registrationCodeColumnExists ? 'registration_code,' : '';
    const [rows] = await pool.execute(
      `SELECT id, package_id, travelers, registrant_name, phone, note, status,
              ${registrationCodeField} invoice_number, submitted_amount_idr
       FROM registration_drafts
       WHERE access_token_hash = ? AND status IN ('draft', 'submitted')
         AND expires_at > UTC_TIMESTAMP()
       LIMIT 1`,
      [hashToken(token)]
    );

    if (rows.length === 0) {
      clearDraftCookie(response, secureCookies);
      response.sendStatus(204);
      return;
    }

    response.json({ registration: toPublicDraft(rows[0]) });
  });

  app.post('/api/registrations/draft', async (request, response) => {
    const validation = await validateDraft(request.body, pool);
    if (validation.error) {
      response.status(400).json({ error: validation.error });
      return;
    }

    const draft = validation.value;
    const token = readDraftToken(request);
    if (token) {
      const tokenHash = hashToken(token);
      const [rows] = await pool.execute(
        `SELECT id
         FROM registration_drafts
         WHERE access_token_hash = ? AND status = 'draft' AND expires_at > UTC_TIMESTAMP()
         LIMIT 1`,
        [tokenHash]
      );

      if (rows.length === 0) {
        clearDraftCookie(response, secureCookies);
        response.status(410).json({ error: 'Masa penyimpanan draft sudah berakhir. Silakan mulai pendaftaran baru.' });
        return;
      }

      const id = rows[0].id;
      const [updateResult] = await pool.execute(
        `UPDATE registration_drafts
         SET package_id = ?, package_name = ?, departure = ?, duration = ?, unit_price_idr = ?,
             travelers = ?, registrant_name = ?, phone = ?, note = ?, updated_at = UTC_TIMESTAMP()
         WHERE id = ? AND access_token_hash = ? AND status = 'draft' AND expires_at > UTC_TIMESTAMP()`,
        [
          draft.packageId,
          draft.packageName,
          draft.departure,
          draft.duration,
          draft.unitPriceIdr,
          draft.travelers,
          draft.name,
          draft.phone,
          draft.note,
          id,
          tokenHash
        ]
      );

      if (updateResult.affectedRows !== 1) {
        clearDraftCookie(response, secureCookies);
        response.status(410).json({ error: 'Masa penyimpanan draft sudah berakhir. Silakan mulai pendaftaran baru.' });
        return;
      }

      response.json({ registration: { id, ...toDraftResponse(draft) } });
      return;
    }

    const newToken = randomBytes(32).toString('base64url');
    const id = randomUUID();
    await pool.execute(
      `INSERT INTO registration_drafts
         (id, access_token_hash, package_id, package_name, departure, duration, unit_price_idr,
          travelers, registrant_name, phone, note, status, created_at, updated_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', UTC_TIMESTAMP(), UTC_TIMESTAMP(),
               DATE_ADD(UTC_TIMESTAMP(), INTERVAL 24 HOUR))`,
      [
        id,
        hashToken(newToken),
        draft.packageId,
        draft.packageName,
        draft.departure,
        draft.duration,
        draft.unitPriceIdr,
        draft.travelers,
        draft.name,
        draft.phone,
        draft.note
      ]
    );

    setDraftCookie(response, newToken, draftLifetimeSeconds, secureCookies);
    response.status(201).json({ registration: { id, ...toDraftResponse(draft) } });
  });

  app.post('/api/registrations/submit', async (request, response) => {
    const token = readDraftToken(request);
    if (!token) {
      response.status(404).json({ error: 'Draft pendaftaran tidak ditemukan.' });
      return;
    }

    const registrationCodeColumnExists = await hasRegistrationCodeColumn();
    const registrationCodeField = registrationCodeColumnExists ? 'registration_code,' : '';
    const [rows] = await pool.execute(
      `SELECT id, unit_price_idr, travelers, registrant_name, phone, status,
              ${registrationCodeField} invoice_number, submitted_amount_idr
       FROM registration_drafts
       WHERE access_token_hash = ? AND status IN ('draft', 'submitted')
         AND expires_at > UTC_TIMESTAMP()
       LIMIT 1`,
      [hashToken(token)]
    );
    const draft = rows[0];
    if (!draft) {
      response.status(404).json({ error: 'Draft pendaftaran tidak ditemukan atau sudah kedaluwarsa.' });
      return;
    }
    if (draft.status === 'submitted') {
      response.json({
        registration: {
          registrationCode: draft.registration_code ?? draft.invoice_number,
          amount: Number(draft.submitted_amount_idr),
          status: 'submitted'
        }
      });
      return;
    }
    if (!draft.registrant_name || !draft.phone) {
      response.status(400).json({ error: 'Lengkapi nama pendaftar dan nomor WhatsApp sebelum mengirim pendaftaran.' });
      return;
    }

    const amount = Number(draft.unit_price_idr) * Number(draft.travelers);
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 999_999_999_999) {
      response.status(400).json({ error: 'Total harga pendaftaran tidak valid.' });
      return;
    }

    const registrationCode = `SWM-${Date.now()}-${randomBytes(4).toString('hex').toUpperCase()}`;
    const codeColumn = registrationCodeColumnExists ? 'registration_code' : 'invoice_number';
    const [updateResult] = await pool.execute(
      `UPDATE registration_drafts
       SET status = 'submitted', ${codeColumn} = ?, submitted_amount_idr = ?,
           updated_at = UTC_TIMESTAMP()
       WHERE id = ? AND access_token_hash = ? AND status = 'draft'
         AND expires_at > UTC_TIMESTAMP()`,
      [registrationCode, amount, draft.id, hashToken(token)]
    );

    if (updateResult.affectedRows !== 1) {
      response.status(409).json({ error: 'Pendaftaran sedang diproses. Muat ulang halaman untuk melihat statusnya.' });
      return;
    }

    response.status(201).json({
      registration: {
        registrationCode,
        amount,
        status: 'submitted'
      }
    });
  });

  app.use('/api/admin', createAdminRouter({ pool, mediaDirectory, secureCookies }));
  app.use('/api/uploads', express.static(mediaDirectory, {
    index: false,
    maxAge: '1y',
    immutable: true
  }));

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'API route not found' });
  });

  app.use((error, _request, response, _next) => {
    console.error('Registration API request failed:', error);
    if (response.headersSent) return;
    if (error?.type === 'entity.parse.failed') {
      response.status(400).json({ error: 'Request body harus berupa JSON yang valid.' });
      return;
    }
    if (error?.type === 'entity.too.large') {
      response.status(413).json({ error: 'Ukuran request terlalu besar.' });
      return;
    }
    response.status(500).json({ error: 'Terjadi kesalahan server. Silakan coba lagi.' });
  });

  return app;
}

function toDraftResponse(draft) {
  return {
    packageId: String(draft.packageId),
    travelers: String(draft.travelers),
    name: draft.name ?? '',
    phone: draft.phone ?? '',
    note: draft.note ?? ''
  };
}
