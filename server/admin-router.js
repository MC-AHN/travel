import { randomBytes, randomUUID } from 'node:crypto';
import cookie from 'cookie';
import express from 'express';
import {
  adminCookieName,
  createAdminToken,
  createAdminAuth,
  verifyAdminPassword,
  verifyAdminToken
} from './admin-auth.js';
import {
  isSafePublicUrl,
  validateArticleContent,
  validateGalleryItem,
  validatePackageContent
} from './admin-validation.js';
import { defaultPackages, defaultSiteContent } from '../src/cms/defaultContent.js';
import { normalizePhoneNumber } from '../src/utils/phone-numbers.js';

const paymentStatuses = new Set(['unpaid', 'paid', 'cancelled']);
const mediaKeys = new Set(['image', 'src', 'poster', 'video', 'logo', 'symbol', 'backgroundmusic']);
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
const paymentProofTypes = new Map([
  ['image/jpeg', { extension: 'jpg', signature: bytes => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff }],
  ['image/png', { extension: 'png', signature: bytes => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) }],
  ['image/webp', { extension: 'webp', signature: bytes => bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' }],
  ['application/pdf', { extension: 'pdf', signature: bytes => bytes.toString('ascii', 0, 5) === '%PDF-' }]
]);
const maximumImageBytes = 15 * 1024 * 1024;
const maximumVideoBytes = 150 * 1024 * 1024;
const maximumPaymentProofBytes = 15 * 1024 * 1024;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function assertNoError(error) {
  if (error) throw error;
}

async function readSiteContent(supabase) {
  const { data, error } = await supabase.from('site_content')
    .select('content_json')
    .eq('id', 1)
    .maybeSingle();
  assertNoError(error);
  return normalizeSiteContent(data?.content_json ?? defaultSiteContent);
}

function normalizeSiteContent(content) {
  const welcomePoster = { ...(content.welcomePoster ?? {}) };
  delete welcomePoster.image;
  delete welcomePoster.alt;
  return { ...content, welcomePoster };
}

function validateMediaOnly(current, updated, key = '') {
  if (typeof current === 'string' && mediaKeys.has(key.toLowerCase())) {
    return typeof updated === 'string' && isSafePublicUrl(updated);
  }
  if (Array.isArray(current)) {
    return Array.isArray(updated) && current.length === updated.length &&
      current.every((item, index) => validateMediaOnly(item, updated[index], key));
  }
  if (current && typeof current === 'object') {
    return Boolean(updated && typeof updated === 'object' && !Array.isArray(updated) &&
      Object.keys(current).length === Object.keys(updated).length &&
      Object.keys(current).every(childKey =>
        Object.hasOwn(updated, childKey) &&
        validateMediaOnly(current[childKey], updated[childKey], childKey)
      ));
  }
  return current === updated;
}

async function writeSiteContent(supabase, content, adminId) {
  const { error } = await supabase.from('site_content').upsert({
    id: 1,
    content_json: content,
    updated_by_admin_id: adminId,
    updated_at: new Date().toISOString()
  }, { onConflict: 'id' });
  assertNoError(error);
}

function withWelcomePosterPackage(content, packageId) {
  const welcomePoster = { ...(content.welcomePoster ?? {}) };
  if (packageId === null) {
    delete welcomePoster.packageId;
  } else {
    welcomePoster.packageId = packageId;
  }
  return { ...content, welcomePoster };
}

async function clearWelcomePosterPackagePin(supabase, packageId, adminId) {
  const content = await readSiteContent(supabase);
  if (Number(content.welcomePoster?.packageId) !== packageId) return;
  await writeSiteContent(supabase, withWelcomePosterPackage(content, null), adminId);
}

function collectStringValues(value, result = []) {
  if (typeof value === 'string') {
    result.push(value);
  } else if (Array.isArray(value)) {
    value.forEach(item => collectStringValues(item, result));
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach(item => collectStringValues(item, result));
  }
  return result;
}

function getPublicStoragePath(value) {
  if (typeof value !== 'string') return null;
  try {
    const pathname = new URL(value).pathname;
    const marker = '/storage/v1/object/public/site-media/';
    const markerIndex = pathname.indexOf(marker);
    if (markerIndex < 0) return null;
    return pathname.slice(markerIndex + marker.length)
      .split('/')
      .map(segment => decodeURIComponent(segment))
      .join('/');
  } catch {
    return null;
  }
}

async function listStorageObjects(storage, prefix = '') {
  const objects = [];
  let offset = 0;
  while (true) {
    const { data, error } = await storage.list(prefix, {
      limit: 1000,
      offset,
      sortBy: { column: 'name', order: 'asc' }
    });
    assertNoError(error);
    if (!data?.length) break;

    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) {
        objects.push(...await listStorageObjects(storage, path));
      } else {
        objects.push({ ...item, path });
      }
    }

    if (data.length < 1000) break;
    offset += 1000;
  }
  return objects;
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

export function createAdminRouter({
  supabase,
  secureCookies,
  jwtSecret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
}) {
  const router = express.Router();
  const { clearAdminCookie, cookieOptions, requireAdmin } = createAdminAuth(supabase, { secureCookies, jwtSecret });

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

    const { data: admin, error } = await supabase
      .from('admin_users')
      .select('id, username, password_hash')
      .eq('username', username)
      .eq('is_active', true)
      .maybeSingle();
    assertNoError(error);
    if (!admin || !(await verifyAdminPassword(password, admin.password_hash))) {
      response.status(401).json({ error: 'Username atau password salah.' });
      return;
    }

    const now = new Date();
    const { token, expiresAt } = await createAdminToken(admin, jwtSecret, now);
    const { data: updated, error: updateError } = await supabase
      .from('admin_users')
      .update({
        admin_token: token,
        admin_token_expires_at: expiresAt.toISOString(),
        last_login_at: now.toISOString()
      })
      .eq('id', admin.id)
      .eq('is_active', true)
      .select('id')
      .maybeSingle();
    assertNoError(updateError);
    if (!updated) {
      response.status(401).json({ error: 'Akun admin tidak aktif. Silakan hubungi pengelola.' });
      return;
    }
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
    if (token && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
      let payload = null;
      try {
        payload = await verifyAdminToken(token, jwtSecret);
      } catch {
        payload = null;
      }
      if (payload) {
        const { error } = await supabase.from('admin_users')
          .update({ admin_token: null, admin_token_expires_at: null })
          .eq('id', payload.sub)
          .eq('admin_token', token);
        assertNoError(error);
      }
    }
    clearAdminCookie(response);
    response.sendStatus(204);
  });

  router.use(requireAdmin);

  router.get('/media', async (_request, response) => {
    const [storageObjects, mediaResult, content, packagesResult] = await Promise.all([
      listStorageObjects(supabase.storage.from('site-media')),
      supabase.from('site_media')
        .select('id,stored_name,original_name,mime_type,byte_size,public_url,created_at'),
      readSiteContent(supabase),
      supabase.from('site_packages').select('content_json')
    ]);
    assertNoError(mediaResult.error);
    assertNoError(packagesResult.error);

    const metadataByPath = new Map((mediaResult.data ?? []).map(item => [item.stored_name, item]));
    const references = [
      ...collectStringValues(content),
      ...(packagesResult.data ?? []).flatMap(row => collectStringValues(row.content_json))
    ];
    const referencedUrls = new Set(references);
    const referencedPaths = new Set(references.map(getPublicStoragePath).filter(Boolean));
    const bucket = supabase.storage.from('site-media');
    response.json({
      assets: storageObjects.map(item => {
        const metadata = metadataByPath.get(item.path);
        const { data } = bucket.getPublicUrl(item.path);
        return {
          id: metadata?.id ?? null,
          path: item.path,
          originalName: metadata?.original_name ?? item.name,
          mimeType: metadata?.mime_type ?? item.metadata?.mimetype ?? '',
          byteSize: Number(metadata?.byte_size ?? item.metadata?.size ?? 0),
          url: metadata?.public_url ?? data.publicUrl,
          createdAt: metadata?.created_at ?? item.created_at ?? null,
          isReferenced: referencedUrls.has(metadata?.public_url ?? data.publicUrl) || referencedPaths.has(item.path)
        };
      })
    });
  });

  router.delete('/media/object', async (request, response) => {
    const objectPath = typeof request.body?.path === 'string' ? request.body.path : '';
    if (!objectPath || objectPath.length > 1024 ||
      objectPath.startsWith('/') ||
      objectPath.split('/').some(segment => !segment || segment === '.' || segment === '..' || segment.includes('\\'))) {
      response.status(400).json({ error: 'Jalur aset tidak valid.' });
      return;
    }

    const [storageObjects, content, packagesResult] = await Promise.all([
      listStorageObjects(supabase.storage.from('site-media')),
      readSiteContent(supabase),
      supabase.from('site_packages').select('content_json')
    ]);
    assertNoError(packagesResult.error);
    if (!storageObjects.some(item => item.path === objectPath)) {
      response.status(404).json({ error: 'Aset tidak ditemukan di Storage.' });
      return;
    }

    const references = [
      ...collectStringValues(content),
      ...(packagesResult.data ?? []).flatMap(row => collectStringValues(row.content_json))
    ];
    if (references.some(value => getPublicStoragePath(value) === objectPath)) {
      response.status(409).json({ error: 'Aset masih digunakan. Ganti atau hapus referensinya di CMS sebelum menghapus file.' });
      return;
    }

    const { error: metadataError } = await supabase.from('site_media')
      .delete()
      .eq('stored_name', objectPath);
    assertNoError(metadataError);
    const { error: storageError } = await supabase.storage.from('site-media').remove([objectPath]);
    assertNoError(storageError);
    response.json({ message: 'Aset berhasil dihapus dari Storage.' });
  });

  router.get('/payment-proofs', async (_request, response) => {
    const [storageObjects, filesResult, registrationsResult] = await Promise.all([
      listStorageObjects(supabase.storage.from('payment-proofs')),
      supabase.from('payment_proof_media')
        .select('id,stored_name,original_name,mime_type,byte_size,created_at'),
      supabase.from('registration_drafts').select('proof_storage_path')
    ]);
    assertNoError(filesResult.error);
    assertNoError(registrationsResult.error);
    const referencedPaths = new Set((registrationsResult.data ?? [])
      .map(registration => registration.proof_storage_path)
      .filter(Boolean));
    const metadataByPath = new Map((filesResult.data ?? []).map(file => [file.stored_name, file]));
    response.json({
      assets: storageObjects.map(item => {
        const metadata = metadataByPath.get(item.path);
        return {
          id: metadata?.id ?? null,
          path: item.path,
          originalName: metadata?.original_name ?? item.name,
          mimeType: metadata?.mime_type ?? item.metadata?.mimetype ?? '',
          byteSize: Number(metadata?.byte_size ?? item.metadata?.size ?? 0),
          createdAt: metadata?.created_at ?? item.created_at ?? null,
          isReferenced: referencedPaths.has(item.path)
        };
      })
    });
  });

  router.get('/payment-proofs/:id/preview', async (request, response) => {
    if (!uuidPattern.test(request.params.id)) {
      response.status(400).json({ error: 'ID bukti transfer tidak valid.' });
      return;
    }
    const { data: proof, error } = await supabase.from('payment_proof_media')
      .select('stored_name')
      .eq('id', request.params.id)
      .maybeSingle();
    assertNoError(error);
    if (!proof) {
      response.status(404).json({ error: 'Bukti transfer tidak ditemukan.' });
      return;
    }
    const { data, error: signedUrlError } = await supabase.storage
      .from('payment-proofs')
      .createSignedUrl(proof.stored_name, 300);
    assertNoError(signedUrlError);
    response.redirect(data.signedUrl);
  });

  router.delete('/payment-proofs/object', async (request, response) => {
    const objectPath = typeof request.body?.path === 'string' ? request.body.path : '';
    const [registrationId, fileName, ...extraSegments] = objectPath.split('/');
    const proofFileMatch = /^([0-9a-f-]{36})\.(?:jpg|png|webp|pdf)$/i.exec(fileName ?? '');
    if (extraSegments.length || !uuidPattern.test(registrationId ?? '') ||
      !uuidPattern.test(proofFileMatch?.[1] ?? '')) {
      response.status(400).json({ error: 'Jalur bukti transfer tidak valid.' });
      return;
    }
    const [storageObjects, proofResult] = await Promise.all([
      listStorageObjects(supabase.storage.from('payment-proofs')),
      supabase.from('payment_proof_media')
        .select('id,stored_name,original_name,mime_type,byte_size,uploaded_by_admin_id,created_at')
        .eq('stored_name', objectPath)
        .maybeSingle()
    ]);
    assertNoError(proofResult.error);
    if (!storageObjects.some(item => item.path === objectPath)) {
      response.status(404).json({ error: 'Bukti transfer tidak ditemukan di Storage.' });
      return;
    }
    const { data: references, error: referenceError } = await supabase.from('registration_drafts')
      .select('id')
      .eq('proof_storage_path', objectPath)
      .limit(1);
    assertNoError(referenceError);
    if (references?.length) {
      response.status(409).json({ error: 'Bukti transfer masih terhubung ke data pendaftaran.' });
      return;
    }

    const proof = proofResult.data;
    if (proof) {
      const { error: deleteError } = await supabase.from('payment_proof_media')
        .delete()
        .eq('id', proof.id);
      if (deleteError?.code === '23503') {
        response.status(409).json({ error: 'Bukti transfer baru saja terhubung ke pendaftaran dan tidak dapat dihapus.' });
        return;
      }
      assertNoError(deleteError);
    }

    const { error: storageError } = await supabase.storage.from('payment-proofs').remove([objectPath]);
    if (storageError) {
      if (proof) {
        const { error: restoreError } = await supabase.from('payment_proof_media').insert(proof);
        if (restoreError) {
          throw new AggregateError([storageError, restoreError], 'Gagal menghapus bukti transfer dan memulihkan indeks aset.');
        }
      }
      throw storageError;
    }
    response.json({ message: 'Bukti transfer dihapus dari Storage.' });
  });

  router.get('/registrations/export.csv', async (_request, response) => {
    const { data, error } = await supabase
      .from('registration_drafts')
      .select('registration_code,registrant_name,phone,package_name,departure,travelers,unit_price_idr,submitted_amount_idr,payment_status,created_at,paid_at')
      .eq('status', 'submitted')
      .order('created_at', { ascending: false });
    assertNoError(error);
    const headers = [
      'Kode pendaftaran', 'Nama', 'WhatsApp', 'Paket', 'Keberangkatan', 'Jumlah jamaah',
      'Harga per jamaah (IDR)', 'Total (IDR)', 'Status pembayaran', 'Tanggal daftar',
      'Tanggal lunas'
    ];
    const lines = (data ?? []).map(row => [
      row.registration_code, row.registrant_name, row.phone, row.package_name, row.departure,
      row.travelers, row.unit_price_idr, row.submitted_amount_idr, row.payment_status,
      row.created_at, row.paid_at
    ].map(csvCell).join(','));
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="pendaftaran.csv"');
    response.send(`\uFEFF${[headers.map(csvCell).join(','), ...lines].join('\r\n')}`);
  });

  router.get('/registrations', async (request, response) => {
    const query = typeof request.query.q === 'string'
      ? request.query.q.trim().replace(/[^\p{L}\p{N}\s.+-]/gu, '').slice(0, 100)
      : '';
    const status = typeof request.query.status === 'string' ? request.query.status : '';
    const page = Math.max(1, Math.min(100_000, Number.parseInt(request.query.page, 10) || 1));
    const pageSize = 25;
    let queryBuilder = supabase.from('registration_drafts')
      .select('id,registration_code,registrant_name,phone,package_name,departure,travelers,submitted_amount_idr,payment_status,created_at,paid_at', { count: 'exact' })
      .eq('status', 'submitted')
      .order('created_at', { ascending: false });

    if (paymentStatuses.has(status)) queryBuilder = queryBuilder.eq('payment_status', status);
    if (query) {
      const pattern = `*${query}*`;
      queryBuilder = queryBuilder.or([
        `registration_code.ilike.${pattern}`,
        `registrant_name.ilike.${pattern}`,
        `phone.ilike.${pattern}`,
        `package_name.ilike.${pattern}`
      ].join(','));
    }
    const { data, count, error } = await queryBuilder.range((page - 1) * pageSize, page * pageSize - 1);
    assertNoError(error);
    response.json({ registrations: data ?? [], page, pageSize, total: count ?? 0 });
  });

  router.get('/registrations/:id', async (request, response) => {
    if (!uuidPattern.test(request.params.id)) {
      response.status(400).json({ error: 'ID pendaftaran tidak valid.' });
      return;
    }
    const { data, error } = await supabase.from('registration_drafts')
      .select('id,registration_code,package_id,package_name,departure,duration,unit_price_idr,travelers,travelers_data,registrant_name,phone,note,submitted_amount_idr,payment_status,proof_storage_path,created_at,updated_at,paid_at')
      .eq('id', request.params.id)
      .eq('status', 'submitted')
      .maybeSingle();
    assertNoError(error);
    if (!data) {
      response.status(404).json({ error: 'Pendaftaran tidak ditemukan.' });
      return;
    }
    let proofMedia = null;
    if (data.proof_storage_path) {
      const { data: proof, error: proofError } = await supabase.from('payment_proof_media')
        .select('id,original_name,mime_type,byte_size')
        .eq('stored_name', data.proof_storage_path)
        .maybeSingle();
      assertNoError(proofError);
      proofMedia = proof;
    }
    response.json({ registration: { ...data, proof_media: proofMedia } });
  });

  router.get('/registrations/:id/proof-preview', async (request, response) => {
    if (!uuidPattern.test(request.params.id)) {
      response.status(400).json({ error: 'ID pendaftaran tidak valid.' });
      return;
    }
    const { data: registration, error } = await supabase.from('registration_drafts')
      .select('proof_storage_path')
      .eq('id', request.params.id)
      .eq('status', 'submitted')
      .maybeSingle();
    assertNoError(error);
    if (!registration?.proof_storage_path) {
      response.status(404).json({ error: 'Bukti transfer tidak ditemukan.' });
      return;
    }
    const { data, error: signedUrlError } = await supabase.storage
      .from('payment-proofs')
      .createSignedUrl(registration.proof_storage_path, 300);
    assertNoError(signedUrlError);
    response.redirect(data.signedUrl);
  });

  router.put('/registrations/:id', async (request, response) => {
    if (!uuidPattern.test(request.params.id)) {
      response.status(400).json({ error: 'ID pendaftaran tidak valid.' });
      return;
    }
    const { data: current, error: currentError } = await supabase.from('registration_drafts')
      .select('id,package_id,travelers,payment_status')
      .eq('id', request.params.id)
      .eq('status', 'submitted')
      .maybeSingle();
    assertNoError(currentError);
    if (!current) {
      response.status(404).json({ error: 'Pendaftaran tidak ditemukan.' });
      return;
    }

    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : '';
    const phone = normalizePhoneNumber(request.body?.phone, request.body?.phoneCountry);
    const note = typeof request.body?.note === 'string' ? request.body.note.trim() : '';
    const travelers = Number(request.body?.travelers);
    const packageId = Number(request.body?.packageId);
    if (!name || name.length > 150 || !phone || note.length > 2000 ||
      !Number.isSafeInteger(travelers) || travelers < 1 || travelers > 100) {
      response.status(400).json({ error: 'Nama, nomor WhatsApp, jumlah jamaah, atau catatan tidak valid.' });
      return;
    }

    const { data: packageRow, error: packageError } = await supabase.from('site_packages')
      .select('id,content_json')
      .eq('id', packageId)
      .eq('is_active', true)
      .maybeSingle();
    assertNoError(packageError);
    if (!packageRow || packageRow.content_json.category !== 'Umrah') {
      response.status(400).json({ error: 'Pilih paket umrah aktif yang tersedia.' });
      return;
    }
    const packageItem = packageRow.content_json;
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

    const { error } = await supabase.from('registration_drafts').update({
      package_id: packageId,
      package_name: packageItem.title,
      departure: packageItem.departure,
      duration: packageItem.duration ?? '',
      unit_price_idr: unitPriceIdr,
      travelers,
      registrant_name: name,
      phone,
      note: note || null,
      submitted_amount_idr: amount,
      updated_at: new Date().toISOString()
    }).eq('id', request.params.id).eq('status', 'submitted');
    assertNoError(error);
    response.json({ message: 'Data pendaftaran diperbarui.' });
  });

  router.patch('/registrations/:id/payment-status', async (request, response) => {
    if (!uuidPattern.test(request.params.id)) {
      response.status(400).json({ error: 'ID pendaftaran tidak valid.' });
      return;
    }
    const status = request.body?.status;
    const proofPath = typeof request.body?.proofStoragePath === 'string' ? request.body.proofStoragePath.trim() : '';
    if (!paymentStatuses.has(status)) {
      response.status(400).json({ error: 'Status pembayaran tidak valid.' });
      return;
    }
    if (proofPath) {
      const expectedPath = new RegExp(`^${request.params.id}/[0-9a-f-]{36}\\.(?:jpg|png|webp|pdf)$`, 'i');
      if (!expectedPath.test(proofPath)) {
        response.status(400).json({ error: 'File bukti transfer tidak valid untuk pendaftaran ini.' });
        return;
      }
      const { data: proof, error: proofError } = await supabase.from('payment_proof_media')
        .select('id')
        .eq('stored_name', proofPath)
        .maybeSingle();
      assertNoError(proofError);
      if (!proof) {
        response.status(400).json({ error: 'File bukti transfer belum tersimpan di Pusat Aset.' });
        return;
      }
    }
    if (status === 'paid' && !proofPath) {
      response.status(400).json({ error: 'Bukti transfer wajib diunggah sebelum status menjadi Lunas.' });
      return;
    }

    const { data, error } = await supabase.rpc('update_registration_payment_status', {
      p_registration_id: request.params.id,
      p_admin_user_id: request.admin.id,
      p_new_status: status,
      p_proof_storage_path: proofPath || null
    });
    assertNoError(error);
    if (data === null) {
      response.status(404).json({ error: 'Pendaftaran tidak ditemukan.' });
      return;
    }
    response.json({ message: data.changed ? 'Status pembayaran diperbarui.' : 'Status pembayaran tidak berubah.' });
  });

  router.get('/packages', async (_request, response) => {
    const { data, error } = await supabase.from('site_packages')
      .select('id,package_key,content_json,is_active,sort_order')
      .order('sort_order')
      .order('id');
    assertNoError(error);
    response.json({
      packages: (data ?? []).map(row => ({
        ...row.content_json,
        id: Number(row.id),
        packageKey: row.package_key,
        isActive: row.is_active,
        sortOrder: row.sort_order
      }))
    });
  });

  router.post('/packages', async (request, response) => {
    const validation = validatePackageContent(request.body?.package);
    if (validation.error) {
      response.status(400).json({ error: validation.error });
      return;
    }
    const sortOrder = Number(request.body?.sortOrder ?? 0);
    if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 100_000) {
      response.status(400).json({ error: 'Urutan paket harus berupa bilangan bulat antara 0 dan 100.000.' });
      return;
    }
    const packageKey = `${validation.value.category.toLowerCase()}-${randomBytes(6).toString('hex')}`;
    const isActive = request.body?.isActive !== false;
    const { data, error } = await supabase.from('site_packages')
      .insert({
        package_key: packageKey,
        content_json: validation.value,
        is_active: isActive,
        sort_order: sortOrder
      })
      .select('id')
      .single();
    assertNoError(error);
    response.status(201).json({
      package: { ...validation.value, id: Number(data.id), packageKey, isActive, sortOrder }
    });
  });

  router.put('/packages/:id', async (request, response) => {
    const id = Number(request.params.id);
    const validation = validatePackageContent(request.body?.package);
    const sortOrder = Number(request.body?.sortOrder ?? 0);
    if (!Number.isSafeInteger(id) || id < 1 || validation.error) {
      response.status(400).json({ error: validation.error || 'ID paket tidak valid.' });
      return;
    }
    if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 100_000) {
      response.status(400).json({ error: 'Urutan paket harus berupa bilangan bulat antara 0 dan 100.000.' });
      return;
    }
    const { data, error } = await supabase.from('site_packages')
      .update({
        content_json: validation.value,
        is_active: request.body?.isActive !== false,
        sort_order: sortOrder,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select('id')
      .maybeSingle();
    assertNoError(error);
    if (!data) {
      response.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    if (request.body?.isActive === false) {
      await clearWelcomePosterPackagePin(supabase, id, request.admin.id);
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

  router.post('/packages/:id/welcome-pin', async (request, response) => {
    const id = Number(request.params.id);
    const pinned = request.body?.pinned;
    if (!Number.isSafeInteger(id) || id < 1 || typeof pinned !== 'boolean') {
      response.status(400).json({ error: 'ID paket atau status pin tidak valid.' });
      return;
    }

    const content = await readSiteContent(supabase);
    if (!pinned) {
      const nextContent = Number(content.welcomePoster?.packageId) === id
        ? withWelcomePosterPackage(content, null)
        : content;
      if (nextContent !== content) {
        await writeSiteContent(supabase, nextContent, request.admin.id);
      }
      response.json({ content: nextContent });
      return;
    }

    const { data, error } = await supabase.from('site_packages')
      .select('id,content_json,is_active')
      .eq('id', id)
      .maybeSingle();
    assertNoError(error);
    if (!data) {
      response.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    if (!data.is_active) {
      response.status(409).json({ error: 'Aktifkan paket sebelum menjadikannya poster sambutan.' });
      return;
    }
    if (typeof data.content_json?.image !== 'string' || !data.content_json.image.trim()) {
      response.status(400).json({ error: 'Pilih gambar paket sebelum menjadikannya poster sambutan.' });
      return;
    }

    const nextContent = withWelcomePosterPackage(content, id);
    await writeSiteContent(supabase, nextContent, request.admin.id);
    response.json({ content: nextContent });
  });

  router.post('/packages/:id/deactivate', async (request, response) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      response.status(400).json({ error: 'ID paket tidak valid.' });
      return;
    }
    const { data, error } = await supabase.from('site_packages')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('id')
      .maybeSingle();
    assertNoError(error);
    if (!data) {
      response.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    await clearWelcomePosterPackagePin(supabase, id, request.admin.id);
    response.sendStatus(204);
  });

  router.delete('/packages/:id', async (request, response) => {
    const id = Number(request.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      response.status(400).json({ error: 'ID paket tidak valid.' });
      return;
    }
    const { data, error } = await supabase.from('site_packages')
      .delete()
      .eq('id', id)
      .select('id')
      .maybeSingle();
    assertNoError(error);
    if (!data) {
      response.status(404).json({ error: 'Paket tidak ditemukan.' });
      return;
    }
    await clearWelcomePosterPackagePin(supabase, id, request.admin.id);
    response.sendStatus(204);
  });

  router.get('/content', async (_request, response) => {
    response.json({ content: await readSiteContent(supabase) });
  });

  router.put('/content', async (request, response) => {
    const currentContent = await readSiteContent(supabase);
    const nextContent = request.body?.content;
    if (!validateMediaOnly(currentContent, nextContent)) {
      response.status(400).json({ error: 'CMS hanya dapat mengganti file foto dan video; teks serta struktur tidak dapat diubah dari menu ini.' });
      return;
    }
    await writeSiteContent(supabase, nextContent, request.admin.id);
    response.json({ message: 'Konten situs disimpan.' });
  });

  router.get('/articles', async (_request, response) => {
    const content = await readSiteContent(supabase);
    response.json({ articles: content.articles?.items ?? [] });
  });

  router.post('/articles', async (request, response) => {
    const validation = validateArticleContent(request.body?.article);
    if (validation.error) {
      response.status(400).json({ error: validation.error });
      return;
    }
    const content = await readSiteContent(supabase);
    const articles = [...(content.articles?.items ?? []), validation.value];
    await writeSiteContent(supabase, {
      ...content,
      articles: { ...content.articles, items: articles }
    }, request.admin.id);
    response.status(201).json({ articles });
  });

  router.put('/articles/:index', async (request, response) => {
    const index = Number(request.params.index);
    const validation = validateArticleContent(request.body?.article);
    if (!Number.isSafeInteger(index) || index < 0 || validation.error) {
      response.status(400).json({ error: validation.error || 'Urutan artikel tidak valid.' });
      return;
    }
    const content = await readSiteContent(supabase);
    const articles = [...(content.articles?.items ?? [])];
    if (index >= articles.length) {
      response.status(404).json({ error: 'Artikel tidak ditemukan.' });
      return;
    }
    articles[index] = validation.value;
    await writeSiteContent(supabase, {
      ...content,
      articles: { ...content.articles, items: articles }
    }, request.admin.id);
    response.json({ articles });
  });

  router.delete('/articles/:index', async (request, response) => {
    const index = Number(request.params.index);
    if (!Number.isSafeInteger(index) || index < 0) {
      response.status(400).json({ error: 'Urutan artikel tidak valid.' });
      return;
    }
    const content = await readSiteContent(supabase);
    const articles = [...(content.articles?.items ?? [])];
    if (index >= articles.length) {
      response.status(404).json({ error: 'Artikel tidak ditemukan.' });
      return;
    }
    articles.splice(index, 1);
    await writeSiteContent(supabase, {
      ...content,
      articles: { ...content.articles, items: articles }
    }, request.admin.id);
    response.json({ articles });
  });

  router.get('/gallery', async (_request, response) => {
    const content = await readSiteContent(supabase);
    response.json({ items: content.gallery?.items ?? [] });
  });

  router.post('/gallery', async (request, response) => {
    const validation = validateGalleryItem(request.body?.item);
    if (validation.error) {
      response.status(400).json({ error: validation.error });
      return;
    }
    const content = await readSiteContent(supabase);
    const items = content.gallery?.items ?? [];
    if (items.length >= 200) {
      response.status(400).json({ error: 'Galeri maksimal berisi 200 item.' });
      return;
    }
    const item = { ...validation.value, id: `gallery-${randomBytes(8).toString('hex')}` };
    const nextItems = [...items, item];
    await writeSiteContent(supabase, {
      ...content,
      gallery: { ...content.gallery, items: nextItems }
    }, request.admin.id);
    response.status(201).json({ items: nextItems });
  });

  router.put('/gallery/:id', async (request, response) => {
    const content = await readSiteContent(supabase);
    const items = content.gallery?.items ?? [];
    const index = items.findIndex(item => item.id === request.params.id);
    if (index < 0) {
      response.status(404).json({ error: 'Item galeri tidak ditemukan.' });
      return;
    }
    const validation = validateGalleryItem(request.body?.item);
    if (validation.error) {
      response.status(400).json({ error: validation.error });
      return;
    }
    const currentItem = items[index];
    const updatedItem = { ...validation.value, id: currentItem.id };
    if (updatedItem.type !== currentItem.type) {
      response.status(400).json({ error: 'Jenis media galeri yang sudah ada tidak dapat diubah.' });
      return;
    }
    const nextItems = items.map((item, itemIndex) => itemIndex === index ? updatedItem : item);
    await writeSiteContent(supabase, {
      ...content,
      gallery: { ...content.gallery, items: nextItems }
    }, request.admin.id);
    response.json({ items: nextItems });
  });

  router.delete('/gallery/:id', async (request, response) => {
    const content = await readSiteContent(supabase);
    const items = content.gallery?.items ?? [];
    if (!items.some(item => item.id === request.params.id)) {
      response.status(404).json({ error: 'Item galeri tidak ditemukan.' });
      return;
    }
    const nextItems = items.filter(item => item.id !== request.params.id);
    await writeSiteContent(supabase, {
      ...content,
      gallery: { ...content.gallery, items: nextItems }
    }, request.admin.id);
    response.json({ items: nextItems });
  });

  router.post('/media/upload-url', async (request, response) => {
    const mimeType = typeof request.body?.mimeType === 'string' ? request.body.mimeType.toLowerCase() : '';
    const uploadType = uploadTypes.get(mimeType);
    const byteSize = Number(request.body?.byteSize);
    const maxBytes = mimeType.startsWith('video/') ? maximumVideoBytes : maximumImageBytes;
    if (!uploadType || !Number.isSafeInteger(byteSize) || byteSize < 1 || byteSize > maxBytes) {
      response.status(400).json({ error: 'Format atau ukuran file tidak didukung. Maksimum foto 15 MB dan video 150 MB.' });
      return;
    }

    const fileId = randomUUID();
    const objectPath = `${request.admin.id}/${fileId}.${uploadType.extension}`;
    const { data, error } = await supabase.storage.from('site-media').createSignedUploadUrl(objectPath);
    assertNoError(error);
    response.status(201).json({ path: objectPath, token: data.token, mimeType, byteSize });
  });

  router.post('/media/complete', async (request, response) => {
    const objectPath = typeof request.body?.path === 'string' ? request.body.path : '';
    const mimeType = typeof request.body?.mimeType === 'string' ? request.body.mimeType.toLowerCase() : '';
    const uploadType = uploadTypes.get(mimeType);
    const byteSize = Number(request.body?.byteSize);
    const suppliedName = typeof request.body?.originalName === 'string' ? request.body.originalName : '';
    const originalName = suppliedName.split(/[\\/]/).at(-1).replace(/[^\w .()-]/g, '_').slice(0, 255);
    const maxBytes = mimeType.startsWith('video/') ? maximumVideoBytes : maximumImageBytes;
    const ownedPath = new RegExp(`^${request.admin.id}/[0-9a-f-]{36}\\.${uploadType?.extension ?? 'invalid'}$`, 'i');
    if (!uploadType || !ownedPath.test(objectPath) ||
      !Number.isSafeInteger(byteSize) || byteSize < 1 || byteSize > maxBytes || !originalName) {
      response.status(400).json({ error: 'Metadata media tidak valid.' });
      return;
    }

    const { data: urlData } = supabase.storage.from('site-media').getPublicUrl(objectPath);
    const fileResponse = await fetch(urlData.publicUrl, {
      headers: { Range: 'bytes=0-15' },
      signal: AbortSignal.timeout(10_000)
    });
    if (fileResponse.status !== 206) {
      response.status(400).json({ error: 'File media belum tersedia atau tidak dapat diverifikasi.' });
      return;
    }
    const signature = Buffer.from(await fileResponse.arrayBuffer());
    if (!uploadType.signature(signature)) {
      await supabase.storage.from('site-media').remove([objectPath]);
      response.status(400).json({ error: 'Isi file tidak sesuai dengan format yang dikirim.' });
      return;
    }

    const mediaId = randomUUID();
    const { error } = await supabase.from('site_media').insert({
      id: mediaId,
      stored_name: objectPath,
      original_name: originalName,
      mime_type: mimeType,
      byte_size: byteSize,
      public_url: urlData.publicUrl,
      uploaded_by_admin_id: request.admin.id
    });
    if (error) {
      await supabase.storage.from('site-media').remove([objectPath]);
      throw error;
    }
    response.status(201).json({
      media: { id: mediaId, originalName, mimeType, byteSize, url: urlData.publicUrl }
    });
  });

  router.post('/registrations/:id/proof-upload-url', async (request, response) => {
    if (!uuidPattern.test(request.params.id)) {
      response.status(400).json({ error: 'ID pendaftaran tidak valid.' });
      return;
    }
    const { data: registration, error: registrationError } = await supabase.from('registration_drafts')
      .select('id')
      .eq('id', request.params.id)
      .eq('status', 'submitted')
      .maybeSingle();
    assertNoError(registrationError);
    if (!registration) {
      response.status(404).json({ error: 'Pendaftaran tidak ditemukan.' });
      return;
    }

    const mimeType = typeof request.body?.mimeType === 'string' ? request.body.mimeType.toLowerCase() : '';
    const uploadType = paymentProofTypes.get(mimeType);
    const byteSize = Number(request.body?.byteSize);
    if (!uploadType || !Number.isSafeInteger(byteSize) || byteSize < 1 || byteSize > maximumPaymentProofBytes) {
      response.status(400).json({ error: 'Format bukti transfer harus JPG, PNG, WebP, atau PDF maksimal 15 MB.' });
      return;
    }

    const objectPath = `${registration.id}/${randomUUID()}.${uploadType.extension}`;
    const { data, error } = await supabase.storage.from('payment-proofs').createSignedUploadUrl(objectPath);
    assertNoError(error);
    response.status(201).json({ path: objectPath, token: data.token, mimeType, byteSize });
  });

  router.post('/registrations/:id/proof-complete', async (request, response) => {
    if (!uuidPattern.test(request.params.id)) {
      response.status(400).json({ error: 'ID pendaftaran tidak valid.' });
      return;
    }
    const { data: registration, error: registrationError } = await supabase.from('registration_drafts')
      .select('id')
      .eq('id', request.params.id)
      .eq('status', 'submitted')
      .maybeSingle();
    assertNoError(registrationError);
    if (!registration) {
      response.status(404).json({ error: 'Pendaftaran tidak ditemukan.' });
      return;
    }

    const objectPath = typeof request.body?.path === 'string' ? request.body.path : '';
    const mimeType = typeof request.body?.mimeType === 'string' ? request.body.mimeType.toLowerCase() : '';
    const uploadType = paymentProofTypes.get(mimeType);
    const byteSize = Number(request.body?.byteSize);
    const suppliedName = typeof request.body?.originalName === 'string' ? request.body.originalName : '';
    const originalName = suppliedName.split(/[\\/]/).at(-1).replace(/[^\w .()-]/g, '_').slice(0, 255);
    const expectedPath = new RegExp(`^${registration.id}/[0-9a-f-]{36}\\.${uploadType?.extension ?? 'invalid'}$`, 'i');
    if (!uploadType || !expectedPath.test(objectPath) ||
      !Number.isSafeInteger(byteSize) || byteSize < 1 || byteSize > maximumPaymentProofBytes || !originalName) {
      response.status(400).json({ error: 'Metadata bukti transfer tidak valid.' });
      return;
    }

    const { data: file, error: downloadError } = await supabase.storage.from('payment-proofs').download(objectPath);
    assertNoError(downloadError);
    const signature = Buffer.from(await file.arrayBuffer());
    if (signature.length !== byteSize || !uploadType.signature(signature)) {
      const { error: removeError } = await supabase.storage.from('payment-proofs').remove([objectPath]);
      assertNoError(removeError);
      response.status(400).json({ error: 'Isi file bukti transfer tidak sesuai dengan format atau ukuran yang dikirim.' });
      return;
    }

    const mediaId = randomUUID();
    const { error: insertError } = await supabase.from('payment_proof_media').insert({
      id: mediaId,
      stored_name: objectPath,
      original_name: originalName,
      mime_type: mimeType,
      byte_size: byteSize,
      uploaded_by_admin_id: request.admin.id
    });
    if (insertError) {
      const { error: removeError } = await supabase.storage.from('payment-proofs').remove([objectPath]);
      if (removeError) {
        throw new AggregateError([insertError, removeError], 'Gagal menyimpan bukti transfer dan membersihkan file sementara.');
      }
      throw insertError;
    }

    response.status(201).json({
      media: { id: mediaId, path: objectPath, originalName, mimeType, byteSize }
    });
  });

  return router;
}

export async function readPublicSiteData(supabase) {
  const [contentResult, packagesResult] = await Promise.all([
    supabase.from('site_content').select('content_json').eq('id', 1).maybeSingle(),
    supabase.from('site_packages')
      .select('id,content_json,is_active,sort_order')
      .eq('is_active', true)
      .order('sort_order')
      .order('id')
  ]);
  assertNoError(contentResult.error);
  assertNoError(packagesResult.error);
  const packageRows = packagesResult.data ?? [];
  const content = normalizeSiteContent(contentResult.data?.content_json ?? defaultSiteContent);
  const hasPinnedActivePackage = packageRows.some(
    row => Number(row.id) === Number(content.welcomePoster?.packageId)
  );
  return {
    content: hasPinnedActivePackage ? content : withWelcomePosterPackage(content, null),
    packages: packageRows.length
      ? packageRows.map(row => ({
        ...row.content_json,
        id: Number(row.id),
        isActive: true,
        sortOrder: row.sort_order
      }))
      : defaultPackages.map((item, index) => ({ ...item, isActive: true, sortOrder: index }))
  };
}
