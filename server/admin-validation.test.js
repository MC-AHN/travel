import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultPackages, defaultSiteContent } from '../src/cms/defaultContent.js';
import {
  isSafePublicUrl,
  isValidDriveFileUrl,
  validatePackageContent,
  validateSiteContent
} from './admin-validation.js';

test('accepts bundled site content and packages for initial seeding', () => {
  assert.equal(validateSiteContent(defaultSiteContent).error, undefined);
  for (const packageItem of defaultPackages) {
    assert.equal(validatePackageContent(packageItem).error, undefined);
  }
});

test('puts the new Umrah offers first and uses their overview poster at first visit', () => {
  assert.deepEqual(defaultPackages.slice(0, 2).map(item => [item.duration, item.price]), [
    ['10 hari', 'Rp28.500.000'],
    ['9 hari', 'Rp31.000.000']
  ]);
  assert.equal(
    defaultSiteContent.welcomePoster.image,
    '/assets/packages/umrah-awal-musim-lampung-2027-overview.jpeg'
  );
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

test('only accepts direct Google Drive or Google Docs proof links', () => {
  assert.equal(isValidDriveFileUrl('https://drive.google.com/file/d/abc_123/view?usp=sharing'), true);
  assert.equal(isValidDriveFileUrl('https://docs.google.com/document/d/abc-123/edit'), true);
  assert.equal(isValidDriveFileUrl('https://example.com/file/d/abc_123/view'), false);
  assert.equal(isValidDriveFileUrl('http://drive.google.com/file/d/abc_123/view'), false);
});
