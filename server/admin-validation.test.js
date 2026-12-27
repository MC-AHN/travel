import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultPackages, defaultSiteContent } from '../src/cms/defaultContent.js';
import {
  isSafePublicUrl,
  validatePackageContent,
  validateSiteContent
} from './admin-validation.js';

test('accepts bundled site content and packages for initial seeding', () => {
  assert.equal(validateSiteContent(defaultSiteContent).error, undefined);
  for (const packageItem of defaultPackages) {
    assert.equal(validatePackageContent(packageItem).error, undefined);
  }
});

test('puts the new Umrah offers first without pinning a default welcome poster', () => {
  assert.deepEqual(defaultPackages.slice(0, 2).map(item => [item.duration, item.price]), [
    ['10 hari', 'Rp28.500.000'],
    ['9 hari', 'Rp31.000.000']
  ]);
  assert.equal(defaultSiteContent.welcomePoster.packageId, null);
  assert.equal(Object.hasOwn(defaultSiteContent.welcomePoster, 'image'), false);
});

test('only accepts safe public media paths and HTTPS media URLs', () => {
  assert.equal(isSafePublicUrl('/assets/packages/example.webp'), true);
  assert.equal(isSafePublicUrl('/api/uploads/example.webp'), true);
  assert.equal(isSafePublicUrl('https://cdn.example.com/photo.webp'), true);
  assert.equal(isSafePublicUrl('javascript:alert(1)'), false);
  assert.equal(isSafePublicUrl('/api/uploads/../.env'), false);

  const content = structuredClone(defaultSiteContent);
  content.hero.videos[0].video = 'javascript:alert(1)';
  assert.match(validateSiteContent(content).error, /hero\.videos\.0\.video/);
});

test('requires a valid company WhatsApp number and supported package details', () => {
  const content = structuredClone(defaultSiteContent);
  content.site.whatsapp = '+62 812-3456';
  assert.match(validateSiteContent(content).error, /WhatsApp/);

  const invalidPackage = { ...defaultPackages[0], price: 'gratis' };
  assert.match(validatePackageContent(invalidPackage).error, /Harga paket/);
});
