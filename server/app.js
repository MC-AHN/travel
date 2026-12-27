import { createHash, randomBytes, randomInt } from 'node:crypto';
import express from 'express';
import { createAdminRouter, readPublicSiteData } from './admin-router.js';
import { defaultPackages, defaultSiteContent } from '../src/cms/defaultContent.js';
import { getPhoneNumberVariants, normalizePhoneNumber } from '../src/utils/phone-numbers.js';

const umrahPackages = defaultPackages.filter(item => item.category === 'Umrah');
function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function generateRegistrationCode() {
  const digits = String(randomInt(0, 1_000_000)).padStart(6, '0');
  return `${digits.slice(0, 3)}-${digits.slice(3)}`;
}

function normalizeRegistrationCode(value) {
  if (typeof value !== 'string') return '';
  const code = value.trim().toUpperCase();
  const compact = code.replace(/[\s-]/g, '');
  if (/^\d{6}$/.test(compact)) {
    return `${compact.slice(0, 3)}-${compact.slice(3)}`;
  }
  const shortCodeMatch = compact.match(/^SWM([A-HJ-NP-Z2-9]{8})$/);
  if (shortCodeMatch) {
    return `SWM-${shortCodeMatch[1].slice(0, 4)}-${shortCodeMatch[1].slice(4)}`;
  }
  return code;
}

function normalizeRegistrantName(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function maskPhone(phone) {
  const value = String(phone ?? '');
  const digits = value.replace(/\D/g, '');
  if (digits.length < 8) return '••••';
  return `${value.startsWith('+') ? '+' : ''}${digits.slice(0, 3)}••••${digits.slice(-4)}`;
}

function toPublicRegistration(row) {
  return {
    registrationCode: row.registration_code ?? row.invoice_number,
    name: row.registrant_name,
    phone: maskPhone(row.phone),
    packageName: row.package_name,
    departure: row.departure,
    duration: row.duration,
    travelers: Number(row.travelers),
    amount: Number(row.submitted_amount_idr),
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
    paidAt: row.paid_at
  };
}

async function validateRegistrationInput(body, supabase) {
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
  if (!Number.isSafeInteger(travelers) || travelers < 1 || travelers > 100) {
    return { error: 'Jumlah jamaah tidak valid.' };
  }
  if (!Array.isArray(body.travelersData) || body.travelersData.length !== travelers) {
    return { error: 'Lengkapi data identitas untuk setiap jamaah.' };
  }
  const travelersData = [];
  for (const [index, traveler] of body.travelersData.entries()) {
    const name = typeof traveler?.name === 'string' ? traveler.name.trim().replace(/\s+/g, ' ') : '';
    const gender = traveler?.gender;
    const birthDate = traveler?.birthDate;
    const passportNumber = typeof traveler?.passportNumber === 'string' ? traveler.passportNumber.trim().toUpperCase() : '';
    const passportExpiry = typeof traveler?.passportExpiry === 'string' ? traveler.passportExpiry.trim() : '';
    const healthNotes = typeof traveler?.healthNotes === 'string' ? traveler.healthNotes.trim() : '';
    if (!name || name.length > 150 || !['male', 'female'].includes(gender) || !isValidDate(birthDate)) {
      return { error: `Lengkapi nama, jenis kelamin, dan tanggal lahir jamaah ${index + 1}.` };
    }
    if (birthDate > new Date().toISOString().slice(0, 10)) {
      return { error: `Tanggal lahir jamaah ${index + 1} tidak boleh di masa depan.` };
    }
    if (passportNumber.length > 20 || (passportNumber && !/^[A-Z0-9 ]+$/.test(passportNumber))) {
      return { error: `Nomor paspor jamaah ${index + 1} tidak valid.` };
    }
    if (passportExpiry && !isValidDate(passportExpiry)) {
      return { error: `Tanggal berlaku paspor jamaah ${index + 1} tidak valid.` };
    }
    if (healthNotes.length > 500) {
      return { error: `Catatan kesehatan jamaah ${index + 1} maksimal 500 karakter.` };
    }
    travelersData.push({
      name,
      gender,
      birthDate,
      passportNumber: passportNumber || null,
      passportExpiry: passportExpiry || null,
      healthNotes: healthNotes || null
    });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const phoneCountry = typeof body.phoneCountry === 'string' ? body.phoneCountry : 'ID';
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (name.length > 150) return { error: 'Nama maksimal 150 karakter.' };
  if (rawPhone.length > 30) return { error: 'Nomor WhatsApp tidak valid.' };
  if (note.length > 2000) return { error: 'Catatan maksimal 2.000 karakter.' };
  if ((name && !rawPhone) || (!name && rawPhone)) {
    return { error: 'Nama pendaftar dan nomor WhatsApp harus diisi bersama.' };
  }

  const phone = rawPhone ? normalizePhoneNumber(rawPhone, phoneCountry) : '';
  if (rawPhone && !phone) {
    return { error: 'Masukkan nomor telepon yang valid untuk negara yang dipilih.' };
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
      travelersData,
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

  app.post('/api/registrations/submit', async (request, response) => {
    const validation = await validateRegistrationInput(request.body, supabase);
    if (validation.error) {
      response.status(400).json({ error: validation.error });
      return;
    }
    const draft = validation.value;
    if (!draft.name || !draft.phone) {
      response.status(400).json({ error: 'Lengkapi nama pendaftar dan nomor WhatsApp sebelum mengirim pendaftaran.' });
      return;
    }
    const amount = draft.unitPriceIdr * draft.travelers;
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 999_999_999_999) {
      response.status(400).json({ error: 'Total harga pendaftaran tidak valid.' });
      return;
    }
    let registration;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const registrationCode = generateRegistrationCode();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase.from('registration_drafts').insert({
        access_token_hash: hashToken(randomBytes(32).toString('base64url')),
        package_id: draft.packageId,
        package_name: draft.packageName,
        departure: draft.departure,
        duration: draft.duration,
        unit_price_idr: draft.unitPriceIdr,
        travelers: draft.travelers,
        travelers_data: draft.travelersData,
        registrant_name: draft.name,
        phone: draft.phone,
        note: draft.note,
        status: 'submitted',
        invoice_number: registrationCode,
        registration_code: registrationCode,
        submitted_amount_idr: amount,
        expires_at: expiresAt
      }).select('registration_code,package_name,departure,duration,travelers,registrant_name,phone,submitted_amount_idr,payment_status,created_at,paid_at')
        .single();
      if (!error) {
        registration = data;
        break;
      }
      if (error.code !== '23505') throw error;
    }
    if (!registration) throw new Error('Unable to allocate a unique registration code after five attempts.');
    response.status(201).json({
      registration: toPublicRegistration(registration)
    });
  });

  app.post('/api/registrations/lookup', async (request, response) => {
    const rawLookupValue = request.body?.lookupValue ?? request.body?.registrationCode;
    const lookupValue = typeof rawLookupValue === 'string' ? rawLookupValue.trim() : '';
    const registrationCode = normalizeRegistrationCode(lookupValue);
    const phoneCountry = typeof request.body?.phoneCountry === 'string' ? request.body.phoneCountry : 'ID';
    const phoneVariants = getPhoneNumberVariants(request.body?.phone, phoneCountry);
    if (!lookupValue || lookupValue.length > 150 || phoneVariants.length === 0) {
      response.status(400).json({ error: 'Masukkan kode pendaftaran atau nama lengkap, serta nomor telepon yang valid.' });
      return;
    }
    const registrationColumns = 'registration_code,invoice_number,registrant_name,phone,package_name,departure,duration,travelers,submitted_amount_idr,payment_status,created_at,paid_at';
    const { data: currentRegistration, error: currentError } = await supabase.from('registration_drafts')
      .select(registrationColumns)
      .eq('registration_code', registrationCode)
      .in('phone', phoneVariants)
      .eq('status', 'submitted')
      .maybeSingle();
    if (currentError) throw currentError;

    let data = currentRegistration;
    if (!data) {
      const { data: legacyRegistration, error: legacyError } = await supabase.from('registration_drafts')
        .select(registrationColumns)
        .eq('invoice_number', registrationCode)
        .in('phone', phoneVariants)
        .eq('status', 'submitted')
        .maybeSingle();
      if (legacyError) throw legacyError;
      data = legacyRegistration;
    }
    if (!data) {
      const { data: phoneRegistrations, error: nameLookupError } = await supabase.from('registration_drafts')
        .select(registrationColumns)
        .in('phone', phoneVariants)
        .eq('status', 'submitted');
      if (nameLookupError) throw nameLookupError;

      const normalizedName = normalizeRegistrantName(lookupValue);
      const matchingRegistrations = (phoneRegistrations ?? [])
        .filter(row => normalizeRegistrantName(row.registrant_name) === normalizedName);
      if (matchingRegistrations.length > 1) {
        response.status(409).json({ error: 'Nama dan nomor telepon cocok dengan lebih dari satu pendaftaran. Gunakan kode pendaftaran agar data yang tepat dapat ditampilkan.' });
        return;
      }
      data = matchingRegistrations[0] ?? null;
    }
    if (!data) {
      response.status(404).json({ error: 'Data tidak ditemukan. Periksa kembali kode pendaftaran atau nama lengkap, serta nomor telepon.' });
      return;
    }
    response.json({ registration: toPublicRegistration(data) });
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
