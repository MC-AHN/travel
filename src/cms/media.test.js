import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveBundledAsset, rewriteBundledAssetUrls } from './media.js';

test('rewrites bundled media paths to public Supabase Storage URLs', () => {
  const previousUrl = process.env.SUPABASE_URL;
  process.env.SUPABASE_URL = 'https://project.supabase.co/';
  try {
    assert.equal(
      resolveBundledAsset('/assets/videos/trip clip.mp4'),
      'https://project.supabase.co/storage/v1/object/public/site-media/assets/videos/trip%20clip.mp4'
    );
    assert.deepEqual(
      rewriteBundledAssetUrls({
        gallery: [{ src: '/assets/guides/guide.webp' }],
        external: 'https://images.example.com/photo.jpg'
      }),
      {
        gallery: [{
          src: 'https://project.supabase.co/storage/v1/object/public/site-media/assets/guides/guide.webp'
        }],
        external: 'https://images.example.com/photo.jpg'
      }
    );
  } finally {
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
  }
});

test('leaves bundled paths unchanged when Supabase is not configured', () => {
  const previousUrl = process.env.SUPABASE_URL;
  delete process.env.SUPABASE_URL;
  try {
    assert.equal(resolveBundledAsset('/assets/logo.png'), '/assets/logo.png');
  } finally {
    if (previousUrl !== undefined) process.env.SUPABASE_URL = previousUrl;
  }
});
