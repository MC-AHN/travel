import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { hashAdminPassword } from './admin-auth.js';
import { createApp } from './app.js';
import { createMemorySupabase } from './test-support/memory-supabase.js';
import { defaultPackages, defaultSiteContent } from '../src/cms/defaultContent.js';

const adminId = '550e8400-e29b-41d4-a716-446655440000';
const jwtSecret = 'test-only-admin-signing-secret-1234567890';
const password = 'correct-horse-battery-42';

function createMediaSupabase(seed = {}) {
  const database = createMemorySupabase(seed);
  const files = new Map();
  const proofFiles = new Map();
  const createBucket = (name, bucketFiles) => ({
    async list(prefix = '', { limit = 1000, offset = 0 } = {}) {
      const prefixWithSlash = prefix ? `${prefix}/` : '';
      const entries = new Map();
      for (const [path, file] of bucketFiles) {
        if (!path.startsWith(prefixWithSlash)) continue;
        const remainder = path.slice(prefixWithSlash.length);
        const [entryName, ...rest] = remainder.split('/');
        entries.set(entryName, rest.length
          ? { name: entryName, id: null }
          : { name: entryName, id: 'storage-object', metadata: file.metadata, created_at: file.created_at });
      }
      return { data: [...entries.values()].sort((left, right) => left.name.localeCompare(right.name)).slice(offset, offset + limit), error: null };
    },
    async createSignedUploadUrl(path) {
      return { data: { path, token: 'test-upload-token' }, error: null };
    },
    async createSignedUrl(path) {
      return { data: { signedUrl: `https://signed.example/${encodeURIComponent(path)}` }, error: null };
    },
    async download(path) {
      const file = bucketFiles.get(path);
      if (!file) return { data: null, error: new Error('Object not found') };
      return { data: new Blob([file.bytes ?? Buffer.alloc(0)]), error: null };
    },
    async remove(paths) {
      paths.forEach(path => bucketFiles.delete(path));
      return { data: paths.map(entryName => ({ name: entryName })), error: null };
    },
    getPublicUrl(path) {
      const encodedPath = path.split('/').map(encodeURIComponent).join('/');
      return { data: { publicUrl: `https://test.supabase.co/storage/v1/object/public/${name}/${encodedPath}` } };
    },
    async uploadToSignedUrl(path, token, file, options) {
      assert.equal(token, 'test-upload-token');
      const bytes = Buffer.from(file);
      bucketFiles.set(path, {
        metadata: { mimetype: options.contentType, size: bytes.length },
        created_at: new Date().toISOString(),
        bytes
      });
      return { data: { path }, error: null };
    }
  });
  const buckets = new Map([
    ['site-media', createBucket('site-media', files)],
    ['payment-proofs', createBucket('payment-proofs', proofFiles)]
  ]);
  database.storage = { from: name => {
    const bucket = buckets.get(name);
    assert.ok(bucket, `Unexpected storage bucket: ${name}`);
    return bucket;
  } };
  database.mediaFiles = files;
  database.paymentProofFiles = proofFiles;
  return database;
}

async function withAdminApi(callback, supabase) {
  const server = createServer(createApp({
    supabase,
    secureCookies: false,
    jwtSecret
  }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    const loginResponse = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ username: 'site-admin', password })
    });
    assert.equal(loginResponse.status, 200);
    const cookie = loginResponse.headers.get('set-cookie').split(';', 1)[0];
    await callback(baseUrl, cookie);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

async function createTestSupabase(content = defaultSiteContent, extraSeed = {}) {
  const passwordHash = await hashAdminPassword(password);
  return createMediaSupabase({
    admin_users: [{
      id: adminId,
      username: 'site-admin',
      password_hash: passwordHash,
      is_active: true,
      admin_token: null,
      admin_token_expires_at: null
    }],
    site_content: [{ id: 1, content_json: content }],
    site_packages: [],
    site_media: [],
    ...extraSeed
  });
}

test('uploads media through a signed URL and indexes the verified object', async () => {
  const supabase = await createTestSupabase();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    if (String(input).startsWith('https://test.supabase.co/storage/')) {
      return new Response(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]), { status: 206 });
    }
    return originalFetch(input, init);
  };

  try {
    await withAdminApi(async (baseUrl, cookie) => {
      const uploadUrlResponse = await fetch(`${baseUrl}/api/admin/media/upload-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ mimeType: 'image/png', byteSize: 12 })
      });
      assert.equal(uploadUrlResponse.status, 201);
      const signedUpload = await uploadUrlResponse.json();
      assert.match(signedUpload.path, new RegExp(`^${adminId}/[0-9a-f-]{36}\\.png$`, 'i'));

      await supabase.storage.from('site-media').uploadToSignedUrl(
        signedUpload.path,
        signedUpload.token,
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]),
        { contentType: 'image/png' }
      );
      const completeResponse = await fetch(`${baseUrl}/api/admin/media/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          path: signedUpload.path,
          mimeType: 'image/png',
          byteSize: 12,
          originalName: 'jamaah.png'
        })
      });
      assert.equal(completeResponse.status, 201);
      assert.equal((await completeResponse.json()).media.originalName, 'jamaah.png');
      assert.equal(supabase.tables.get('site_media').length, 1);
    }, supabase);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('lists referenced assets and refuses to delete them, but deletes unused objects', async () => {
  const content = structuredClone(defaultSiteContent);
  content.hero.image = 'https://test.supabase.co/storage/v1/object/public/site-media/used/hero.webp';
  content.gallery.items = [{
    id: 'gallery-asset-test',
    type: 'photo',
    title: 'Foto uji galeri',
    description: '',
    src: 'https://test.supabase.co/storage/v1/object/public/site-media/gallery/photo.webp'
  }];
  const supabase = await createTestSupabase(content, {
    site_packages: [{
      content_json: {
        image: 'https://test.supabase.co/storage/v1/object/public/site-media/packages/package.webp'
      }
    }],
    site_media: [{
      id: 'media-1',
      stored_name: 'used/hero.webp',
      original_name: 'hero.webp',
      mime_type: 'image/webp',
      byte_size: 100,
      public_url: content.hero.image
    }]
  });
  supabase.mediaFiles.set('used/hero.webp', { metadata: { mimetype: 'image/webp', size: 100 } });
  supabase.mediaFiles.set('unused/old.webp', { metadata: { mimetype: 'image/webp', size: 80 } });
  supabase.mediaFiles.set('packages/package.webp', { metadata: { mimetype: 'image/webp', size: 90 } });
  supabase.mediaFiles.set('gallery/photo.webp', { metadata: { mimetype: 'image/webp', size: 70 } });

  await withAdminApi(async (baseUrl, cookie) => {
    const listResponse = await fetch(`${baseUrl}/api/admin/media`, { headers: { Cookie: cookie } });
    assert.equal(listResponse.status, 200);
    const assets = (await listResponse.json()).assets;
    assert.equal(assets.find(asset => asset.path === 'used/hero.webp').isReferenced, true);
    assert.equal(assets.find(asset => asset.path === 'unused/old.webp').isReferenced, false);
    assert.equal(assets.find(asset => asset.path === 'packages/package.webp').isReferenced, true);
    assert.equal(assets.find(asset => asset.path === 'gallery/photo.webp').isReferenced, true);

    const protectedDelete = await fetch(`${baseUrl}/api/admin/media/object`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ path: 'used/hero.webp' })
    });
    assert.equal(protectedDelete.status, 409);
    assert.equal(supabase.mediaFiles.has('used/hero.webp'), true);

    const unusedDelete = await fetch(`${baseUrl}/api/admin/media/object`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ path: 'unused/old.webp' })
    });
    assert.equal(unusedDelete.status, 200);
    assert.equal(supabase.mediaFiles.has('unused/old.webp'), false);

    const invalidDelete = await fetch(`${baseUrl}/api/admin/media/object`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ path: '../used/hero.webp' })
    });
    assert.equal(invalidDelete.status, 400);

    const galleryDelete = await fetch(`${baseUrl}/api/admin/gallery/gallery-asset-test`, {
      method: 'DELETE',
      headers: { Cookie: cookie }
    });
    assert.equal(galleryDelete.status, 200);
    assert.equal(supabase.mediaFiles.has('gallery/photo.webp'), true);

    const refreshedAssets = (await (await fetch(`${baseUrl}/api/admin/media`, {
      headers: { Cookie: cookie }
    })).json()).assets;
    assert.equal(refreshedAssets.find(asset => asset.path === 'gallery/photo.webp').isReferenced, false);

    const galleryAssetDelete = await fetch(`${baseUrl}/api/admin/media/object`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ path: 'gallery/photo.webp' })
    });
    assert.equal(galleryAssetDelete.status, 200);
    assert.equal(supabase.mediaFiles.has('gallery/photo.webp'), false);
  }, supabase);
});

test('protects media inventory and deletion endpoints with admin authentication', async () => {
  const supabase = await createTestSupabase();
  const server = createServer(createApp({ supabase, secureCookies: false, jwtSecret }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const listResponse = await fetch(`${baseUrl}/api/admin/media`);
    assert.equal(listResponse.status, 401);
    const deleteResponse = await fetch(`${baseUrl}/api/admin/media/object`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'unused/old.webp' })
    });
    assert.equal(deleteResponse.status, 401);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('permanently deletes a package without deleting registration history', async () => {
  const packageRow = {
    id: 12,
    package_key: 'umrah-archived',
    content_json: {
      category: 'Umrah',
      title: 'Paket lama',
      image: 'https://test.supabase.co/storage/v1/object/public/site-media/packages/old-cover.webp'
    },
    is_active: true,
    sort_order: 0
  };
  const registration = {
    id: 'registration-1',
    package_id: packageRow.id,
    package_name: 'Paket lama',
    departure: 'Mei 2027',
    submitted_amount_idr: 28_000_000
  };
  const supabase = await createTestSupabase(defaultSiteContent, {
    site_packages: [packageRow],
    registration_drafts: [registration]
  });
  supabase.mediaFiles.set('packages/old-cover.webp', { metadata: { mimetype: 'image/webp', size: 120 } });

  await withAdminApi(async (baseUrl, cookie) => {
    const beforeDelete = (await (await fetch(`${baseUrl}/api/admin/media`, {
      headers: { Cookie: cookie }
    })).json()).assets;
    assert.equal(beforeDelete.find(asset => asset.path === 'packages/old-cover.webp').isReferenced, true);

    const deactivateResponse = await fetch(`${baseUrl}/api/admin/packages/${packageRow.id}/deactivate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: '{}'
    });
    assert.equal(deactivateResponse.status, 204);
    assert.equal(supabase.tables.get('site_packages')[0].is_active, false);
    const inactiveAssets = (await (await fetch(`${baseUrl}/api/admin/media`, {
      headers: { Cookie: cookie }
    })).json()).assets;
    assert.equal(inactiveAssets.find(asset => asset.path === 'packages/old-cover.webp').isReferenced, true);

    const deleteResponse = await fetch(`${baseUrl}/api/admin/packages/${packageRow.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie }
    });
    assert.equal(deleteResponse.status, 204);
    assert.equal(supabase.tables.get('site_packages').length, 0);
    assert.deepEqual(supabase.tables.get('registration_drafts'), [registration]);

    const afterDelete = (await (await fetch(`${baseUrl}/api/admin/media`, {
      headers: { Cookie: cookie }
    })).json()).assets;
    assert.equal(afterDelete.find(asset => asset.path === 'packages/old-cover.webp').isReferenced, false);
    const deleteCover = await fetch(`${baseUrl}/api/admin/media/object`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ path: 'packages/old-cover.webp' })
    });
    assert.equal(deleteCover.status, 200);
    assert.equal(supabase.mediaFiles.has('packages/old-cover.webp'), false);

    const deactivateMissingResponse = await fetch(`${baseUrl}/api/admin/packages/${packageRow.id}/deactivate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: '{}'
    });
    assert.equal(deactivateMissingResponse.status, 404);
  }, supabase);
});

test('pins one active package for the welcome poster and clears the pin when removed', async () => {
  const firstPackage = {
    id: 12,
    package_key: 'umrah-first',
    content_json: { title: 'Paket Pertama', image: 'https://test.supabase.co/first.webp' },
    is_active: true,
    sort_order: 0
  };
  const secondPackage = {
    id: 13,
    package_key: 'umrah-second',
    content_json: { title: 'Paket Kedua', image: 'https://test.supabase.co/second.webp' },
    is_active: true,
    sort_order: 1
  };
  const supabase = await createTestSupabase(structuredClone(defaultSiteContent), {
    site_packages: [firstPackage, secondPackage]
  });

  await withAdminApi(async (baseUrl, cookie) => {
    const setPin = (id, pinned) => fetch(`${baseUrl}/api/admin/packages/${id}/welcome-pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ pinned })
    });

    const firstPinResponse = await setPin(firstPackage.id, true);
    assert.equal(firstPinResponse.status, 200);
    assert.equal(supabase.tables.get('site_content')[0].content_json.welcomePoster.packageId, firstPackage.id);

    const secondPinResponse = await setPin(secondPackage.id, true);
    assert.equal(secondPinResponse.status, 200);
    assert.equal(supabase.tables.get('site_content')[0].content_json.welcomePoster.packageId, secondPackage.id);

    const staleUnpinResponse = await setPin(firstPackage.id, false);
    assert.equal(staleUnpinResponse.status, 200);
    assert.equal(supabase.tables.get('site_content')[0].content_json.welcomePoster.packageId, secondPackage.id);

    const unpinResponse = await setPin(secondPackage.id, false);
    assert.equal(unpinResponse.status, 200);
    assert.equal(Object.hasOwn(supabase.tables.get('site_content')[0].content_json.welcomePoster, 'packageId'), false);

    const repinResponse = await setPin(firstPackage.id, true);
    assert.equal(repinResponse.status, 200);
    const deactivateResponse = await fetch(`${baseUrl}/api/admin/packages/${firstPackage.id}/deactivate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: '{}'
    });
    assert.equal(deactivateResponse.status, 204);
    assert.equal(Object.hasOwn(supabase.tables.get('site_content')[0].content_json.welcomePoster, 'packageId'), false);
  }, supabase);
});

test('ignores legacy welcome poster images so unused files can be deleted', async () => {
  const content = structuredClone(defaultSiteContent);
  content.welcomePoster.image = 'https://test.supabase.co/storage/v1/object/public/site-media/welcome/legacy.webp';
  content.welcomePoster.alt = 'Poster lama';
  content.welcomePoster.packageId = defaultPackages[0].id;
  const supabase = await createTestSupabase(content);
  supabase.mediaFiles.set('welcome/legacy.webp', { metadata: { mimetype: 'image/webp', size: 120 } });

  await withAdminApi(async (baseUrl, cookie) => {
    const publicContent = await (await fetch(`${baseUrl}/api/public/site`)).json();
    assert.equal(Object.hasOwn(publicContent.content.welcomePoster, 'image'), false);
    assert.equal(Object.hasOwn(publicContent.content.welcomePoster, 'packageId'), false);

    const assetsResponse = await fetch(`${baseUrl}/api/admin/media`, {
      headers: { Cookie: cookie }
    });
    const assets = (await assetsResponse.json()).assets;
    assert.equal(assets.find(asset => asset.path === 'welcome/legacy.webp').isReferenced, false);

    const deleteResponse = await fetch(`${baseUrl}/api/admin/media/object`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ path: 'welcome/legacy.webp' })
    });
    assert.equal(deleteResponse.status, 200);
    assert.equal(supabase.mediaFiles.has('welcome/legacy.webp'), false);
  }, supabase);
});

test('stores payment proofs privately and prevents deleting a proof while referenced', async () => {
  const registration = {
    id: '660e8400-e29b-41d4-a716-446655440001',
    registration_code: '123-456',
    status: 'submitted',
    payment_status: 'unpaid',
    proof_drive_url: null,
    proof_storage_path: null,
    package_name: 'Paket uji',
    departure: 'Mei 2027',
    duration: '9 hari',
    unit_price_idr: 28_000_000,
    travelers: 1,
    submitted_amount_idr: 28_000_000,
    registrant_name: 'Jamaah Uji',
    phone: '+6281234567890',
    note: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  const supabase = await createTestSupabase(defaultSiteContent, {
    registration_drafts: [registration],
    payment_proof_media: []
  });

  await withAdminApi(async (baseUrl, cookie) => {
    const uploadUrlResponse = await fetch(`${baseUrl}/api/admin/registrations/${registration.id}/proof-upload-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ mimeType: 'application/pdf', byteSize: 12 })
    });
    assert.equal(uploadUrlResponse.status, 201);
    const upload = await uploadUrlResponse.json();
    assert.match(upload.path, new RegExp(`^${registration.id}/[0-9a-f-]{36}\\.pdf$`, 'i'));

    const proofBytes = Buffer.from('%PDF-1.7test');
    await supabase.storage.from('payment-proofs').uploadToSignedUrl(
      upload.path,
      upload.token,
      proofBytes,
      { contentType: 'application/pdf' }
    );
    const completeResponse = await fetch(`${baseUrl}/api/admin/registrations/${registration.id}/proof-complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        path: upload.path,
        mimeType: 'application/pdf',
        byteSize: proofBytes.length,
        originalName: 'bukti-transfer.pdf'
      })
    });
    assert.equal(completeResponse.status, 201);
    const { media } = await completeResponse.json();
    assert.equal(media.originalName, 'bukti-transfer.pdf');

    const driveProofResponse = await fetch(`${baseUrl}/api/admin/registrations/${registration.id}/payment-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        status: 'paid',
        proofDriveUrl: 'https://drive.google.com/file/d/example/view'
      })
    });
    assert.equal(driveProofResponse.status, 400);
    assert.equal(registration.payment_status, 'unpaid');

    const patchResponse = await fetch(`${baseUrl}/api/admin/registrations/${registration.id}/payment-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ status: 'paid', proofStoragePath: media.path })
    });
    assert.equal(patchResponse.status, 200);
    assert.equal(registration.proof_storage_path, media.path);

    const orphanPath = `${registration.id}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.pdf`;
    supabase.paymentProofFiles.set(orphanPath, {
      metadata: { mimetype: 'application/pdf', size: 12 },
      created_at: new Date().toISOString(),
      bytes: proofBytes
    });
    const privateProofs = (await (await fetch(`${baseUrl}/api/admin/payment-proofs`, {
      headers: { Cookie: cookie }
    })).json()).assets;
    const registeredProof = privateProofs.find(asset => asset.path === media.path);
    assert.equal(registeredProof.isReferenced, true);
    assert.equal(registeredProof.originalName, 'bukti-transfer.pdf');
    assert.ok(privateProofs.some(asset => asset.path === orphanPath && !asset.id));

    const orphanDeleteResponse = await fetch(`${baseUrl}/api/admin/payment-proofs/object`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ path: orphanPath })
    });
    assert.equal(orphanDeleteResponse.status, 200);
    assert.equal(supabase.paymentProofFiles.has(orphanPath), false);

    const previewResponse = await fetch(`${baseUrl}/api/admin/registrations/${registration.id}/proof-preview`, {
      headers: { Cookie: cookie },
      redirect: 'manual'
    });
    assert.equal(previewResponse.status, 302);
    assert.match(previewResponse.headers.get('location'), /^https:\/\/signed\.example\//);

    const protectedDelete = await fetch(`${baseUrl}/api/admin/payment-proofs/object`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ path: media.path })
    });
    assert.equal(protectedDelete.status, 409);
    assert.equal(supabase.paymentProofFiles.has(media.path), true);

    const clearProofResponse = await fetch(`${baseUrl}/api/admin/registrations/${registration.id}/payment-status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ status: 'unpaid', proofStoragePath: '' })
    });
    assert.equal(clearProofResponse.status, 200);
    const unusedProofs = (await (await fetch(`${baseUrl}/api/admin/payment-proofs`, {
      headers: { Cookie: cookie }
    })).json()).assets;
    assert.equal(unusedProofs[0].isReferenced, false);

    const deleteResponse = await fetch(`${baseUrl}/api/admin/payment-proofs/object`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ path: media.path })
    });
    assert.equal(deleteResponse.status, 200);
    assert.equal(supabase.paymentProofFiles.has(media.path), false);
    assert.equal(supabase.tables.get('payment_proof_media').length, 0);
  }, supabase);
});
