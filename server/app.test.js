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

test('creates and restores a registration draft with an HttpOnly cookie', async () => {
  await withApiServer(async (baseUrl, supabase) => {
    const { response, token } = await createDraft(baseUrl, { packageId: '1', travelers: '2' });
    assert.equal(response.status, 201);
    assert.match(response.headers.get('set-cookie'), /HttpOnly/i);
    assert.match(response.headers.get('set-cookie'), /SameSite=Lax/i);
    assert.equal(supabase.tables.get('registration_drafts').length, 1);

    const restoreResponse = await fetch(`${baseUrl}/api/registrations/draft`, {
      headers: { Cookie: token }
    });
    assert.equal(restoreResponse.status, 200);
    assert.deepEqual(await restoreResponse.json(), {
      registration: {
        id: supabase.tables.get('registration_drafts')[0].id,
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

test('updates draft contact details without creating another row', async () => {
  await withApiServer(async (baseUrl, supabase) => {
    const { token } = await createDraft(baseUrl, { packageId: '1', travelers: '1' });
    const response = await fetch(`${baseUrl}/api/registrations/draft`, {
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
    assert.equal(response.status, 200);
    assert.equal(supabase.tables.get('registration_drafts').length, 1);
    const saved = supabase.tables.get('registration_drafts')[0];
    assert.equal(saved.package_id, 2);
    assert.equal(saved.registrant_name, 'Jamaah Contoh');
    assert.equal(saved.phone, '+6281234567890');
    assert.equal(saved.unit_price_idr, 29500000);
  });
});

test('rejects invalid packages and incomplete contact details', async () => {
  await withApiServer(async (baseUrl, supabase) => {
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
    assert.equal(supabase.tables.get('registration_drafts')?.length ?? 0, 0);
  });
});

test('submits once with a unique registration code and server-calculated total', async () => {
  await withApiServer(async (baseUrl, supabase) => {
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
    assert.equal(supabase.tables.get('registration_drafts').length, 1);
  });
});

test('returns a useful API error for oversized JSON requests', async () => {
  await withApiServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/api/registrations/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ padding: 'x'.repeat(2 * 1024 * 1024 + 1) })
    });
    assert.equal(response.status, 413);
  });
});
