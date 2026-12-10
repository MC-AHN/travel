import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createProductionApp } from './start.js';

test('production server serves the built app for routes and keeps API 404s as JSON', async () => {
  const distDirectory = await mkdtemp(join(tmpdir(), 'travel-dist-'));
  await mkdir(join(distDirectory, 'assets'));
  await writeFile(join(distDirectory, 'index.html'), '<main>production build</main>');
  await writeFile(join(distDirectory, 'assets', 'app.js'), 'window.ready = true;');

  const server = createServer(createProductionApp({
    supabase: {},
    distDirectory
  }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const homeResponse = await fetch(baseUrl);
    assert.equal(homeResponse.status, 200);
    assert.equal(await homeResponse.text(), '<main>production build</main>');

    const articleResponse = await fetch(`${baseUrl}/artikel/contoh`);
    assert.equal(articleResponse.status, 200);
    assert.equal(await articleResponse.text(), '<main>production build</main>');

    const assetResponse = await fetch(`${baseUrl}/assets/app.js`);
    assert.equal(assetResponse.status, 200);
    assert.equal(await assetResponse.text(), 'window.ready = true;');

    const apiResponse = await fetch(`${baseUrl}/api/unknown`);
    assert.equal(apiResponse.status, 404);
    assert.deepEqual(await apiResponse.json(), { error: 'API route not found' });
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await rm(distDirectory, { recursive: true, force: true });
  }
});
