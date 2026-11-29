import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import test from 'node:test';
import { createApp } from './app.js';

function createMemoryPool({ registrationCodeColumn = true } = {}) {
  const rows = new Map();
  const findByTokenHash = tokenHash => rows.get(tokenHash);

  return {
    rows,
    async query() {
      return [[{ health: 1 }]];
    },
    async execute(sql, params) {
      if (sql.includes('SELECT registration_code FROM registration_drafts LIMIT 0')) {
        if (!registrationCodeColumn) {
          throw Object.assign(new Error('Unknown column registration_code.'), { code: 'ER_BAD_FIELD_ERROR' });
        }
        return [[], []];
      }

      if (sql.includes('FROM site_packages')) {
        throw Object.assign(new Error('Table site_packages does not exist.'), { code: 'ER_NO_SUCH_TABLE' });
      }

      if (sql.includes('FROM site_content')) {
        throw Object.assign(new Error('Table site_content does not exist.'), { code: 'ER_NO_SUCH_TABLE' });
      }

      if (sql.includes('SELECT id, package_id')) {
        const row = findByTokenHash(params[0]);
        return [[row ? {
          ...row,
          invoice_number: row.invoice_number ?? null,
          submitted_amount_idr: row.submitted_amount_idr ?? null
        } : undefined].filter(Boolean)];
      }

      if (sql.includes('SELECT id, unit_price_idr')) {
        const row = findByTokenHash(params[0]);
        return [[row ? { ...row } : undefined].filter(Boolean)];
      }

      if (sql.includes('SELECT id') && sql.includes('access_token_hash')) {
        const row = findByTokenHash(params[0]);
        return [[row?.status === 'draft' ? { id: row.id } : undefined].filter(Boolean)];
      }

      if (sql.includes("SET status = 'submitted'")) {
        const [registrationCode, amount, id, tokenHash] = params;
        const row = findByTokenHash(tokenHash);
        if (!row || row.id !== id || row.status !== 'draft') {
          return [{ affectedRows: 0 }];
        }
        Object.assign(row, {
          status: 'submitted',
          [sql.includes('registration_code') ? 'registration_code' : 'invoice_number']: registrationCode,
          submitted_amount_idr: amount
        });
        return [{ affectedRows: 1 }];
      }

      if (sql.includes('UPDATE registration_drafts')) {
        const [packageId, packageName, departure, duration, unitPriceIdr, travelers, name, phone, note, id, tokenHash] = params;
        const row = findByTokenHash(tokenHash);
        if (!row || row.id !== id || row.status !== 'draft') return [{ affectedRows: 0 }];
        Object.assign(row, {
          package_id: packageId,
          package_name: packageName,
          departure,
          duration,
          unit_price_idr: unitPriceIdr,
          travelers,
          registrant_name: name,
          phone,
          note
        });
        return [{ affectedRows: 1 }];
      }

      if (sql.includes('INSERT INTO registration_drafts')) {
        const [id, tokenHash, packageId, packageName, departure, duration, unitPriceIdr, travelers, name, phone, note] = params;
        rows.set(tokenHash, {
          id,
          access_token_hash: tokenHash,
          package_id: packageId,
          package_name: packageName,
          departure,
          duration,
          unit_price_idr: unitPriceIdr,
          travelers,
          registrant_name: name,
          phone,
          note,
          status: 'draft'
        });
        return [{ affectedRows: 1 }];
      }

      throw new Error(`Unexpected SQL in test: ${sql}`);
    }
  };
}

async function withApiServer(callback) {
  const pool = createMemoryPool();
  const server = createServer(createApp({ pool, secureCookies: false }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    await callback(`http://127.0.0.1:${port}`, pool);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

async function createDraft(baseUrl, body) {
  const response = await fetch(`${baseUrl}/api/registrations/draft`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return {
    response,
    token: response.headers.get('set-cookie').split(';', 1)[0]
  };
}

test('creates a draft and restores it using the HttpOnly cookie', async () => {
  await withApiServer(async (baseUrl, pool) => {
    const { response, token } = await createDraft(baseUrl, { packageId: '1', travelers: '2' });

    assert.equal(response.status, 201);
    const cookieHeader = response.headers.get('set-cookie');
    assert.match(cookieHeader, /HttpOnly/i);
    assert.match(cookieHeader, /SameSite=Lax/i);
    assert.match(cookieHeader, /Max-Age=86400/i);
    assert.equal(pool.rows.size, 1);

    const savedHash = createHash('sha256').update(decodeURIComponent(token.split('=')[1])).digest('hex');
    assert.equal(pool.rows.has(savedHash), true);

    const restoreResponse = await fetch(`${baseUrl}/api/registrations/draft`, {
      headers: { Cookie: token }
    });
    assert.equal(restoreResponse.status, 200);
    assert.deepEqual(await restoreResponse.json(), {
      registration: {
        id: pool.rows.get(savedHash).id,
        packageId: '1',
        travelers: '2',
        name: '',
        phone: '',
        note: '',
        status: 'draft'
      }
    });
  });
});

test('serves bundled public content until the CMS migration is installed', async () => {
  await withApiServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/api/public/site`);
    const result = await response.json();

    assert.equal(response.status, 200);
    assert.equal(result.content.site.name, 'Safar Wisata Madina');
    assert.ok(result.packages.some(item => item.category === 'Umrah'));
  });
});

test('updates a saved draft with contact details without creating a second row', async () => {
  await withApiServer(async (baseUrl, pool) => {
    const { token } = await createDraft(baseUrl, { packageId: '1', travelers: '1' });
    const updateResponse = await fetch(`${baseUrl}/api/registrations/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: token },
      body: JSON.stringify({
        packageId: '2',
        travelers: '2',
        name: 'Jamaah Contoh',
        phone: '+62 812-3456-7890',
        note: 'Catatan'
      })
    });

    assert.equal(updateResponse.status, 200);
    assert.equal(pool.rows.size, 1);
    const saved = [...pool.rows.values()][0];
    assert.equal(saved.package_id, 2);
    assert.equal(saved.registrant_name, 'Jamaah Contoh');
    assert.equal(saved.phone, '+6281234567890');
    assert.equal(saved.unit_price_idr, 29500000);
  });
});

test('rejects invalid package IDs and incomplete contact pairs', async () => {
  await withApiServer(async (baseUrl, pool) => {
    const invalidPackage = await fetch(`${baseUrl}/api/registrations/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ packageId: '999', travelers: '1' })
    });
    assert.equal(invalidPackage.status, 400);

    const incompleteContact = await fetch(`${baseUrl}/api/registrations/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ packageId: '1', travelers: '1', name: 'Jamaah' })
    });
    assert.equal(incompleteContact.status, 400);
    assert.equal(pool.rows.size, 0);
  });
});

test('submits registration with a unique registration code and server-calculated total', async () => {
  await withApiServer(async (baseUrl, pool) => {
    const { token } = await createDraft(baseUrl, {
      packageId: '1',
      travelers: '2',
      name: 'Jamaah Contoh',
      phone: '+6281234567890'
    });
    const submit = () => fetch(`${baseUrl}/api/registrations/submit`, {
      method: 'POST',
      headers: { Cookie: token }
    });

    const firstResponse = await submit();
    assert.equal(firstResponse.status, 201);
    const firstResult = await firstResponse.json();
    assert.match(firstResult.registration.registrationCode, /^SWM-\d+-[A-F0-9]{8}$/);
    assert.equal(firstResult.registration.amount, 58000000);
    assert.equal(firstResult.registration.status, 'submitted');

    const secondResponse = await submit();
    assert.equal(secondResponse.status, 200);
    assert.deepEqual(await secondResponse.json(), firstResult);
    assert.equal(pool.rows.size, 1);

    const restoreResponse = await fetch(`${baseUrl}/api/registrations/draft`, {
      headers: { Cookie: token }
    });
    const restored = await restoreResponse.json();
    assert.equal(restored.registration.registrationCode, firstResult.registration.registrationCode);
    assert.equal(restored.registration.amount, 58000000);
    assert.equal(restored.registration.status, 'submitted');

    const removedPaymentRoutes = await Promise.all([
      fetch(`${baseUrl}/api/payments/config`),
      fetch(`${baseUrl}/api/registrations/payment`, { method: 'POST' }),
      fetch(`${baseUrl}/api/webhooks/doku`, { method: 'POST' })
    ]);
    assert.deepEqual(removedPaymentRoutes.map(response => response.status), [404, 404, 404]);
  });
});

test('continues using the legacy invoice column until migration 004 adds registration codes', async () => {
  const pool = createMemoryPool({ registrationCodeColumn: false });
  const server = createServer(createApp({ pool, secureCookies: false }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const baseUrl = `http://127.0.0.1:${port}`;
    const { token } = await createDraft(baseUrl, {
      packageId: '1',
      travelers: '1',
      name: 'Jamaah Contoh',
      phone: '+6281234567890'
    });
    const response = await fetch(`${baseUrl}/api/registrations/submit`, {
      method: 'POST',
      headers: { Cookie: token }
    });
    const result = await response.json();

    assert.equal(response.status, 201);
    assert.match(result.registration.registrationCode, /^SWM-\d+-[A-F0-9]{8}$/);
    assert.equal([...pool.rows.values()][0].invoice_number, result.registration.registrationCode);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('does not submit a registration without required contact details', async () => {
  await withApiServer(async (baseUrl) => {
    const { token } = await createDraft(baseUrl, { packageId: '1', travelers: '1' });
    const response = await fetch(`${baseUrl}/api/registrations/submit`, {
      method: 'POST',
      headers: { Cookie: token }
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /nama pendaftar dan nomor WhatsApp/);
  });
});

test('rejects totals outside the supported invoice amount range', async () => {
  await withApiServer(async (baseUrl, pool) => {
    const { token } = await createDraft(baseUrl, {
      packageId: '1',
      travelers: '2147483647',
      name: 'Jamaah Contoh',
      phone: '+6281234567890'
    });
    const response = await fetch(`${baseUrl}/api/registrations/submit`, {
      method: 'POST',
      headers: { Cookie: token }
    });

    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /Total harga/);
    assert.equal([...pool.rows.values()][0].status, 'draft');
  });
});
