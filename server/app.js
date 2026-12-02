import { createHash, randomBytes } from 'node:crypto';
import cookie from 'cookie';
import express from 'express';
import { createAdminRouter, readPublicSiteData } from './admin-router.js';
import { defaultPackages, defaultSiteContent } from '../src/cms/defaultContent.js';

const draftCookieName = 'safar_registration_draft';
const draftLifetimeSeconds = 24 * 60 * 60;
const umrahPackages = defaultPackages.filter(item => item.category === 'Umrah');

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

function toDraftResponse(draft) {
  return {
    packageId: String(draft.packageId),
    travelers: String(draft.travelers),
    name: draft.name ?? '',
    phone: draft.phone ?? '',
    note: draft.note ?? ''
  };
}

async function validateDraft(body, supabase) {
  const packageId = Number(body?.packageId);
  const { data: packageRow, error } = await supabase.from('site_packages')
    .select('content_json')
    .eq('id', packageId)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw error;

  const packageItem = packageRow?.content_json ?? umrahPackages.find(item => item.id === packageId);
  if (!packageItem || packageItem.category !== 'Umrah') {
    return { error: 'Pilih paket umrah yang tersedia.' };
  }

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
      duration: packageItem.duration ?? '',
      unitPriceIdr,
      travelers,
      name: name || null,
      phone: phone || null,
      note: note || null
    }
  };
}

export function createApp({
  supabase,
  secureCookies = process.env.NODE_ENV === 'production',
  jwtSecret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
}) {
  if (!supabase) throw new Error('A Supabase client is required to create the API.');

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', async (_request, response) => {
    const { error } = await supabase.from('site_content').select('id').limit(1);
    if (error) {
      response.status(503).json({ status: 'error', message: 'Supabase is unavailable or the schema has not been installed.' });
      return;
    }
    response.json({ status: 'ok' });
  });

  app.get('/api/public/site', async (_request, response) => {
    response.json(await readPublicSiteData(supabase));
  });

  app.get('/api/registrations/draft', async (request, response) => {
    const token = readDraftToken(request);
    if (!token) {
      response.sendStatus(204);
      return;
    }
    const { data, error } = await supabase.from('registration_drafts')
      .select('id,package_id,travelers,registrant_name,phone,note,status,registration_code,invoice_number,submitted_amount_idr')
      .eq('access_token_hash', hashToken(token))
      .in('status', ['draft', 'submitted'])
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      clearDraftCookie(response, secureCookies);
      response.sendStatus(204);
      return;
    }
    response.json({ registration: toPublicDraft(data) });
  });

  app.post('/api/registrations/draft', async (request, response) => {
    const validation = await validateDraft(request.body, supabase);
    if (validation.error) {
      response.status(400).json({ error: validation.error });
      return;
    }
    const draft = validation.value;
    const token = readDraftToken(request);
    const tokenHash = token ? hashToken(token) : null;

    if (token) {
      const { data: existing, error: existingError } = await supabase.from('registration_drafts')
        .select('id')
        .eq('access_token_hash', tokenHash)
        .eq('status', 'draft')
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();
      if (existingError) throw existingError;
      if (!existing) {
        clearDraftCookie(response, secureCookies);
        response.status(410).json({ error: 'Masa penyimpanan draft sudah berakhir. Silakan mulai pendaftaran baru.' });
        return;
      }

      const { data, error } = await supabase.from('registration_drafts').update({
        package_id: draft.packageId,
        package_name: draft.packageName,
        departure: draft.departure,
        duration: draft.duration,
        unit_price_idr: draft.unitPriceIdr,
        travelers: draft.travelers,
        registrant_name: draft.name,
        phone: draft.phone,
        note: draft.note,
        updated_at: new Date().toISOString()
      }).eq('id', existing.id)
        .eq('access_token_hash', tokenHash)
        .eq('status', 'draft')
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        response.status(410).json({ error: 'Masa penyimpanan draft sudah berakhir. Silakan mulai pendaftaran baru.' });
        return;
      }
      response.json({ registration: { id: data.id, ...toDraftResponse(draft) } });
      return;
    }

    const newToken = randomBytes(32).toString('base64url');
    const { data, error } = await supabase.from('registration_drafts').insert({
      access_token_hash: hashToken(newToken),
      package_id: draft.packageId,
      package_name: draft.packageName,
      departure: draft.departure,
      duration: draft.duration,
      unit_price_idr: draft.unitPriceIdr,
      travelers: draft.travelers,
      registrant_name: draft.name,
      phone: draft.phone,
      note: draft.note,
      expires_at: new Date(Date.now() + draftLifetimeSeconds * 1000).toISOString()
    }).select('id').single();
    if (error) throw error;
    setDraftCookie(response, newToken, draftLifetimeSeconds, secureCookies);
    response.status(201).json({ registration: { id: data.id, ...toDraftResponse(draft) } });
  });

  app.post('/api/registrations/submit', async (request, response) => {
    const token = readDraftToken(request);
    if (!token) {
      response.status(404).json({ error: 'Draft pendaftaran tidak ditemukan.' });
      return;
    }
    const tokenHash = hashToken(token);
    const { data: draft, error } = await supabase.from('registration_drafts')
      .select('id,unit_price_idr,travelers,registrant_name,phone,status,registration_code,invoice_number,submitted_amount_idr')
      .eq('access_token_hash', tokenHash)
      .in('status', ['draft', 'submitted'])
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    if (error) throw error;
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
    const { data: updated, error: updateError } = await supabase.from('registration_drafts').update({
      status: 'submitted',
      invoice_number: registrationCode,
      registration_code: registrationCode,
      submitted_amount_idr: amount,
      updated_at: new Date().toISOString()
    }).eq('id', draft.id)
      .eq('access_token_hash', tokenHash)
      .eq('status', 'draft')
      .select('id')
      .maybeSingle();
    if (updateError) throw updateError;

    if (!updated) {
      const { data: latest, error: latestError } = await supabase.from('registration_drafts')
        .select('registration_code,invoice_number,submitted_amount_idr,status')
        .eq('id', draft.id)
        .maybeSingle();
      if (latestError) throw latestError;
      if (latest?.status === 'submitted') {
        response.json({
          registration: {
            registrationCode: latest.registration_code ?? latest.invoice_number,
            amount: Number(latest.submitted_amount_idr),
            status: 'submitted'
          }
        });
        return;
      }
      response.status(409).json({ error: 'Pendaftaran sedang diproses. Muat ulang halaman untuk melihat statusnya.' });
      return;
    }

    response.status(201).json({
      registration: { registrationCode, amount, status: 'submitted' }
    });
  });

  app.use('/api/admin', createAdminRouter({ supabase, secureCookies, jwtSecret }));
  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'API route not found' });
  });

  app.use((error, _request, response, _next) => {
    console.error('API request failed:', error);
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
