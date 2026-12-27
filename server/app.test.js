import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { defaultPackages, defaultSiteContent } from '../src/cms/defaultContent.js';
import { createApp } from './app.js';
import { createMemorySupabase } from './test-support/memory-supabase.js';

function createTestSupabase() {
  return createMemorySupabase({
    site_content: [{ id: 1, content_json: defaultSiteContent }],
    site_packages: defaultPackages.map((content_json, index) => ({
      id: content_json.id,
      package_key: `package-${content_json.id}`,
      content_json,
      is_active: true,
      sort_order: index
    }))
  });
}

async function withApiServer(callback, supabase = createTestSupabase()) {
  const server = createServer(createApp({
    supabase,
    secureCookies: false,
    jwtSecret: 'test-only-admin-signing-secret-1234567890'
  }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    await callback(`http://127.0.0.1:${port}`, supabase);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

function registrationBody(overrides = {}) {
  const travelers = overrides.travelers ?? '2';
  const travelersData = Array.from({ length: Number(travelers) }, (_, index) => ({
    name: `Jamaah Contoh ${index + 1}`,
    gender: index === 0 ? 'male' : 'female',
    birthDate: '1990-01-15',
    passportNumber: '',
    passportExpiry: '',
    healthNotes: ''
  }));
  return {
    packageId: '1',
    travelers,
    travelersData,
    name: 'Jamaah Contoh',
    phoneCountry: 'ID',
    phone: '0812 3456 7890',
    note: 'Catatan',
    ...overrides,
    travelersData: overrides.travelersData ?? travelersData
  };
}

async function submitRegistration(baseUrl, body = registrationBody()) {
  return fetch(`${baseUrl}/api/registrations/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

test('health endpoint checks the configured Supabase schema', async () => {
  await withApiServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });
  });
});

test('public endpoint returns editable site content and active packages', async () => {
  await withApiServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/api/public/site`);
    const result = await response.json();
    assert.equal(response.status, 200);
    assert.equal(result.content.site.name, defaultSiteContent.site.name);
    assert.equal(result.packages.length, defaultPackages.length);
  });
});

test('submits a separate registration with a short code and no cookie', async () => {
  await withApiServer(async (baseUrl, supabase) => {
    const response = await submitRegistration(baseUrl);
    assert.equal(response.status, 201);
    assert.equal(response.headers.get('set-cookie'), null);

    const result = await response.json();
    assert.match(result.registration.registrationCode, /^\d{3}-\d{3}$/);
    assert.equal(result.registration.amount, 58000000);
    assert.equal(result.registration.paymentStatus, 'unpaid');
    assert.equal(result.registration.packageName, defaultPackages.find(item => item.id === 1).title);
    assert.equal(result.registration.phone, '+628••••7890');
    assert.equal(result.registration.travelers, 2);
    assert.equal(Object.hasOwn(result.registration, 'travelersData'), false);
    assert.equal(supabase.tables.get('registration_drafts').length, 1);
    assert.equal(supabase.tables.get('registration_drafts')[0].status, 'submitted');
    assert.equal(supabase.tables.get('registration_drafts')[0].phone, '+6281234567890');
    assert.equal(supabase.tables.get('registration_drafts')[0].travelers_data.length, 2);
    assert.equal(supabase.tables.get('registration_drafts')[0].travelers_data[1].name, 'Jamaah Contoh 2');
  });
});

test('requires a separate valid identity for every traveler', async () => {
  await withApiServer(async (baseUrl, supabase) => {
    const incompleteGroup = await submitRegistration(baseUrl, registrationBody({
      travelers: '2',
      travelersData: [registrationBody().travelersData[0]]
    }));
    assert.equal(incompleteGroup.status, 400);

    const invalidIdentity = await submitRegistration(baseUrl, registrationBody({
      travelers: '1',
      travelersData: [{ ...registrationBody({ travelers: '1' }).travelersData[0], birthDate: '2035-02-31' }]
    }));
    assert.equal(invalidIdentity.status, 400);
    assert.equal(supabase.tables.get('registration_drafts')?.length ?? 0, 0);
  });
});

test('creates independent registrations and looks them up by code and phone', async () => {
  await withApiServer(async (baseUrl, supabase) => {
    const firstResponse = await submitRegistration(baseUrl);
    const first = (await firstResponse.json()).registration;
    const secondResponse = await submitRegistration(baseUrl, registrationBody({
      packageId: '2',
      travelers: '1',
      note: ''
    }));
    const second = (await secondResponse.json()).registration;

    assert.notEqual(first.registrationCode, second.registrationCode);
    assert.equal(supabase.tables.get('registration_drafts').length, 2);

    const lookupResponse = await fetch(`${baseUrl}/api/registrations/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registrationCode: second.registrationCode.replaceAll('-', ''),
        phoneCountry: 'ID',
        phone: '0812 3456 7890'
      })
    });
    assert.equal(lookupResponse.status, 200);
    const lookup = (await lookupResponse.json()).registration;
    assert.equal(lookup.registrationCode, second.registrationCode);
    assert.equal(lookup.name, 'Jamaah Contoh');
    assert.equal(lookup.packageName, defaultPackages.find(item => item.id === 2).title);
    assert.equal(lookup.amount, 29500000);
    assert.equal(lookup.paymentStatus, 'unpaid');
    assert.equal(Object.hasOwn(lookup, 'note'), false);

    const wrongPhoneResponse = await fetch(`${baseUrl}/api/registrations/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registrationCode: second.registrationCode,
        phoneCountry: 'ID',
        phone: '+6281111111111'
      })
    });
    assert.equal(wrongPhoneResponse.status, 404);
  });
});

test('looks up a registration by full name and phone', async () => {
  await withApiServer(async baseUrl => {
    const submitResponse = await submitRegistration(baseUrl);
    const submitted = (await submitResponse.json()).registration;
    const lookupResponse = await fetch(`${baseUrl}/api/registrations/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lookupValue: '  jamaah   contoh ',
        phoneCountry: 'ID',
        phone: '0812 3456 7890'
      })
    });

    assert.equal(lookupResponse.status, 200);
    assert.equal((await lookupResponse.json()).registration.registrationCode, submitted.registrationCode);
  });
});

test('asks for a registration code when name and phone match multiple registrations', async () => {
  await withApiServer(async baseUrl => {
    await submitRegistration(baseUrl);
    await submitRegistration(baseUrl);
    const response = await fetch(`${baseUrl}/api/registrations/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lookupValue: 'Jamaah Contoh',
        phoneCountry: 'ID',
        phone: '0812 3456 7890'
      })
    });

    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /Gunakan kode pendaftaran/);
  });
});

test('rejects invalid packages and incomplete registration contact details', async () => {
  await withApiServer(async (baseUrl, supabase) => {
    const invalidPackage = await submitRegistration(baseUrl, registrationBody({ packageId: '999' }));
    assert.equal(invalidPackage.status, 400);

    const incompleteContact = await submitRegistration(baseUrl, registrationBody({ name: '', phone: '' }));
    assert.equal(incompleteContact.status, 400);

    const invalidPhone = await submitRegistration(baseUrl, registrationBody({ phone: 'not a number' }));
    assert.equal(invalidPhone.status, 400);
    assert.equal(supabase.tables.get('registration_drafts')?.length ?? 0, 0);
  });
});

test('normalizes international phone numbers using the selected country', async () => {
  await withApiServer(async (baseUrl, supabase) => {
    const submitResponse = await submitRegistration(baseUrl, registrationBody({
      phoneCountry: 'GB',
      phone: '020 7031 3000'
    }));
    assert.equal(submitResponse.status, 201);
    const savedPhone = supabase.tables.get('registration_drafts')[0].phone;
    assert.equal(savedPhone, '+442070313000');

    const registration = (await submitResponse.json()).registration;
    const lookupResponse = await fetch(`${baseUrl}/api/registrations/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registrationCode: registration.registrationCode,
        phoneCountry: 'GB',
        phone: '020 7031 3000'
      })
    });
    assert.equal(lookupResponse.status, 200);
  });
});

test('rejects invalid registration lookup fields', async () => {
  await withApiServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/api/registrations/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registrationCode: 'SWM-TEST-CODE',
        phoneCountry: 'XX',
        phone: '081234567890'
      })
    });
    assert.equal(response.status, 400);
  });
});

test('looks up legacy registrations by invoice number and phone', async () => {
  const supabase = createTestSupabase();
  supabase.tables.set('registration_drafts', [{
    id: 'legacy-registration',
    registration_code: null,
    invoice_number: 'REG-2026-123456',
    registrant_name: 'Jamaah Lama',
    phone: '+6281234567890',
    package_name: 'Paket Lama',
    departure: 'Desember 2026',
    duration: '9 hari',
    travelers: 1,
    submitted_amount_idr: 29500000,
    payment_status: 'paid',
    created_at: '2026-11-30T10:00:00.000Z',
    paid_at: '2026-12-01T10:00:00.000Z',
    status: 'submitted'
  }]);

  await withApiServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/api/registrations/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registrationCode: 'REG-2026-123456',
        phone: '0812 3456 7890'
      })
    });
    assert.equal(response.status, 200);
    const registration = (await response.json()).registration;
    assert.equal(registration.registrationCode, 'REG-2026-123456');
    assert.equal(registration.paymentStatus, 'paid');
    assert.equal(registration.paidAt, '2026-12-01T10:00:00.000Z');
  }, supabase);
});

test('returns a useful API error for oversized JSON requests', async () => {
  await withApiServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/api/registrations/lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ padding: 'x'.repeat(2 * 1024 * 1024 + 1) })
    });
    assert.equal(response.status, 413);
  });
});
