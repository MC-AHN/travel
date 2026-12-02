import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { createApp } from './app.js';
import { createAdminToken, hashAdminPassword, verifyAdminPassword, verifyAdminToken } from './admin-auth.js';
import { createMemorySupabase } from './test-support/memory-supabase.js';
import { defaultSiteContent } from '../src/cms/defaultContent.js';

const jwtSecret = 'test-only-admin-signing-secret-1234567890';

test('hashes admin passwords and verifies them without storing plaintext', async () => {
  const password = 'correct-horse-battery-42';
  const encodedHash = await hashAdminPassword(password);

  assert.match(encodedHash, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.notEqual(encodedHash, password);
  assert.equal(await verifyAdminPassword(password, encodedHash), true);
  assert.equal(await verifyAdminPassword('incorrect-password', encodedHash), false);
});

test('rejects admin passwords outside the configured length range', async () => {
  await assert.rejects(() => hashAdminPassword('short'), /12 to 128 characters/);
  await assert.rejects(() => hashAdminPassword('x'.repeat(129)), /12 to 128 characters/);
});

test('JWT signatures prevent token edits and expired JWTs are rejected', async () => {
  const issued = await createAdminToken({
    id: '550e8400-e29b-41d4-a716-446655440000',
    username: 'site-admin'
  }, jwtSecret);
  const tampered = `${issued.token.slice(0, -1)}${issued.token.endsWith('a') ? 'b' : 'a'}`;
  await assert.rejects(() => verifyAdminToken(tampered, jwtSecret));

  const expired = await createAdminToken({
    id: '550e8400-e29b-41d4-a716-446655440000',
    username: 'site-admin'
  }, jwtSecret, new Date(Date.now() - 13 * 60 * 60 * 1000));
  await assert.rejects(() => verifyAdminToken(expired.token, jwtSecret));
});

test('admin login creates an HttpOnly session that can be revoked by logout', async () => {
  const passwordHash = await hashAdminPassword('correct-horse-battery-42');
  const admin = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    username: 'site-admin',
    password_hash: passwordHash,
    is_active: true,
    admin_token: null,
    admin_token_expires_at: null
  };
  const supabase = createMemorySupabase({
    admin_users: [admin],
    site_content: [{ id: 1, content_json: defaultSiteContent }]
  });
  const server = createServer(createApp({ supabase, secureCookies: false, jwtSecret }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const blockedLoginResponse = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://attacker.example' },
      body: JSON.stringify({ username: admin.username, password: 'correct-horse-battery-42' })
    });
    assert.equal(blockedLoginResponse.status, 403);

    const loginResponse = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ username: admin.username, password: 'correct-horse-battery-42' })
    });
    assert.equal(loginResponse.status, 200);
    const cookieHeader = loginResponse.headers.get('set-cookie');
    assert.match(cookieHeader, /HttpOnly/i);
    assert.match(cookieHeader, /SameSite=Strict/i);
    const sessionCookie = cookieHeader.split(';', 1)[0];
    const firstToken = sessionCookie.split('=').slice(1).join('=');
    assert.equal(firstToken.split('.').length, 3);
    assert.equal(admin.admin_token, firstToken);
    assert.ok(admin.admin_token_expires_at);

    const textEditResponse = await fetch(`${baseUrl}/api/admin/content`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({
        content: {
          ...defaultSiteContent,
          hero: { ...defaultSiteContent.hero, title: 'Edited title' }
        }
      })
    });
    assert.equal(textEditResponse.status, 400);

    const mediaContent = structuredClone(defaultSiteContent);
    mediaContent.hero.videos[0].video = 'https://media.example/hero.mp4';
    const mediaEditResponse = await fetch(`${baseUrl}/api/admin/content`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({ content: mediaContent })
    });
    assert.equal(mediaEditResponse.status, 200);

    const newArticle = {
      tag: 'PANDUAN',
      title: 'Artikel tes baru',
      description: 'Ringkasan artikel tes.',
      image: 'https://media.example/article.webp',
      readTime: '3 menit baca',
      introduction: 'Pembuka artikel tes.',
      sections: [{ heading: 'Bagian awal', paragraphs: ['Isi artikel tes.'], points: [] }]
    };
    const createArticleResponse = await fetch(`${baseUrl}/api/admin/articles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({ article: newArticle })
    });
    assert.equal(createArticleResponse.status, 201);
    const createdArticles = (await createArticleResponse.json()).articles;
    assert.equal(createdArticles.at(-1).title, newArticle.title);

    const updateArticleResponse = await fetch(`${baseUrl}/api/admin/articles/${createdArticles.length - 1}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({ article: { ...newArticle, title: 'Artikel tes diperbarui' } })
    });
    assert.equal(updateArticleResponse.status, 200);
    const updatedArticles = (await updateArticleResponse.json()).articles;
    assert.equal(updatedArticles.at(-1).title, 'Artikel tes diperbarui');

    const deleteArticleResponse = await fetch(`${baseUrl}/api/admin/articles/${updatedArticles.length - 1}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie }
    });
    assert.equal(deleteArticleResponse.status, 200);
    assert.equal((await deleteArticleResponse.json()).articles.length, updatedArticles.length - 1);

    const newGalleryItem = {
      type: 'photo',
      title: 'Foto galeri tes',
      description: 'Foto untuk menguji CMS galeri.',
      alt: 'Dokumentasi perjalanan',
      src: 'https://media.example/gallery-test.webp'
    };
    const createGalleryResponse = await fetch(`${baseUrl}/api/admin/gallery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({ item: newGalleryItem })
    });
    assert.equal(createGalleryResponse.status, 201);
    const createdGalleryItems = (await createGalleryResponse.json()).items;
    const createdGalleryItem = createdGalleryItems.at(-1);
    assert.equal(createdGalleryItem.title, newGalleryItem.title);
    assert.match(createdGalleryItem.id, /^gallery-[a-f0-9]{16}$/);

    const updateGalleryResponse = await fetch(`${baseUrl}/api/admin/gallery/${createdGalleryItem.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({ item: { ...createdGalleryItem, src: 'https://media.example/gallery-updated.webp' } })
    });
    assert.equal(updateGalleryResponse.status, 200);
    const updatedGalleryItems = (await updateGalleryResponse.json()).items;
    assert.equal(updatedGalleryItems.at(-1).src, 'https://media.example/gallery-updated.webp');

    const updateGalleryTextResponse = await fetch(`${baseUrl}/api/admin/gallery/${createdGalleryItem.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
      body: JSON.stringify({ item: { ...updatedGalleryItems.at(-1), title: 'Judul diperbarui', description: 'Deskripsi diperbarui.' } })
    });
    assert.equal(updateGalleryTextResponse.status, 200);
    const textUpdatedItems = (await updateGalleryTextResponse.json()).items;
    assert.equal(textUpdatedItems.at(-1).title, 'Judul diperbarui');
    assert.equal(textUpdatedItems.at(-1).description, 'Deskripsi diperbarui.');

    const deleteGalleryResponse = await fetch(`${baseUrl}/api/admin/gallery/${createdGalleryItem.id}`, {
      method: 'DELETE',
      headers: { Cookie: sessionCookie }
    });
    assert.equal(deleteGalleryResponse.status, 200);
    assert.equal((await deleteGalleryResponse.json()).items.length, createdGalleryItems.length - 1);

    const secondLoginResponse = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl },
      body: JSON.stringify({ username: admin.username, password: 'correct-horse-battery-42' })
    });
    const secondSessionCookie = secondLoginResponse.headers.get('set-cookie').split(';', 1)[0];
    const revokedSessionResponse = await fetch(`${baseUrl}/api/admin/session`, {
      headers: { Cookie: sessionCookie }
    });
    assert.equal(revokedSessionResponse.status, 401);

    const sessionResponse = await fetch(`${baseUrl}/api/admin/session`, {
      headers: { Cookie: secondSessionCookie }
    });
    assert.equal(sessionResponse.status, 200);
    assert.deepEqual(await sessionResponse.json(), { admin: { username: admin.username } });

    const logoutResponse = await fetch(`${baseUrl}/api/admin/logout`, {
      method: 'POST',
      headers: { Cookie: secondSessionCookie, Origin: baseUrl }
    });
    assert.equal(logoutResponse.status, 204);
    assert.equal(admin.admin_token, null);
    assert.equal(admin.admin_token_expires_at, null);
    const expiredResponse = await fetch(`${baseUrl}/api/admin/session`, {
      headers: { Cookie: secondSessionCookie }
    });
    assert.equal(expiredResponse.status, 401);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
