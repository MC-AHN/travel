import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const rootDirectory = fileURLToPath(new URL('../', import.meta.url));
const assetDirectory = join(rootDirectory, 'public', 'assets');
const supabaseUrl = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const mimeTypes = new Map([
  ['.jpeg', 'image/jpeg'],
  ['.jpg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.mp4', 'video/mp4'],
  ['.mp3', 'audio/mpeg']
]);

if (!supabaseUrl || !secretKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required.');
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false
  }
});

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const entryPath = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(entryPath));
    else if (entry.isFile()) files.push(entryPath);
  }
  return files;
}

function publicUrlFor(objectPath) {
  const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/site-media/${encodedPath}`;
}

const files = await collectFiles(assetDirectory);
const unsupportedFiles = files.filter(filePath => !mimeTypes.has(extname(filePath).toLowerCase()));
if (unsupportedFiles.length) {
  throw new Error(`Unsupported asset types:\n${unsupportedFiles.join('\n')}`);
}

const migratedUrls = new Map();
let totalBytes = 0;

for (const filePath of files) {
  const objectPath = `assets/${relative(assetDirectory, filePath).split(sep).join('/')}`;
  migratedUrls.set(`/${objectPath}`, publicUrlFor(objectPath));
}
const madinahPosterUrl = migratedUrls.get('/assets/videos/gallery-hero-madinah.webp');
if (!madinahPosterUrl) throw new Error('Required Madinah gallery poster is missing from public/assets.');
migratedUrls.set('/assets/videos/hero-madinah-poster.webp', madinahPosterUrl);

function collectLocalAssetUrls(value, urls = new Set()) {
  if (typeof value === 'string' && value.startsWith('/assets/')) urls.add(value);
  else if (Array.isArray(value)) value.forEach(child => collectLocalAssetUrls(child, urls));
  else if (value && typeof value === 'object') {
    Object.values(value).forEach(child => collectLocalAssetUrls(child, urls));
  }
  return urls;
}

const { data: siteRow, error: siteReadError } = await supabase.from('site_content')
  .select('id,content_json')
  .eq('id', 1)
  .maybeSingle();
if (siteReadError) throw siteReadError;
if (!siteRow) throw new Error('site_content row 1 is missing; seed the site content before migrating assets.');

const { data: packages, error: packagesReadError } = await supabase.from('site_packages')
  .select('id,content_json');
if (packagesReadError) throw packagesReadError;

const localAssetUrls = new Set([
  ...collectLocalAssetUrls(siteRow.content_json),
  ...(packages ?? []).flatMap(packageRow => [...collectLocalAssetUrls(packageRow.content_json)])
]);
const unmappedUrls = [...localAssetUrls].filter(url => !migratedUrls.has(url));
if (unmappedUrls.length) {
  throw new Error(`CMS references assets missing from public/assets:\n${unmappedUrls.join('\n')}`);
}

for (const filePath of files) {
  const extension = extname(filePath).toLowerCase();
  const contentType = mimeTypes.get(extension);
  if (!contentType) throw new Error(`Unsupported asset type: ${filePath}`);

  const objectPath = `assets/${relative(assetDirectory, filePath).split(sep).join('/')}`;
  const bytes = await readFile(filePath);
  const { error } = await supabase.storage.from('site-media').upload(objectPath, bytes, {
    cacheControl: '31536000',
    contentType,
    upsert: true
  });
  if (error) throw new Error(`Failed to upload ${objectPath}: ${error.message}`);

  totalBytes += bytes.byteLength;
}

function rewriteAssetUrls(value) {
  if (typeof value === 'string') return migratedUrls.get(value) ?? value;
  if (Array.isArray(value)) return value.map(rewriteAssetUrls);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, rewriteAssetUrls(child)])
    );
  }
  return value;
}

const { data: latestSiteRow, error: latestSiteReadError } = await supabase.from('site_content')
  .select('id,content_json')
  .eq('id', 1)
  .maybeSingle();
if (latestSiteReadError) throw latestSiteReadError;
if (!latestSiteRow) throw new Error('site_content row 1 disappeared during asset migration.');

const nextContent = rewriteAssetUrls(latestSiteRow.content_json);
if (JSON.stringify(nextContent) !== JSON.stringify(latestSiteRow.content_json)) {
  const { error } = await supabase.from('site_content')
    .update({ content_json: nextContent, updated_at: new Date().toISOString() })
    .eq('id', 1);
  if (error) throw error;
}

const { data: latestPackages, error: latestPackagesReadError } = await supabase.from('site_packages')
  .select('id,content_json');
if (latestPackagesReadError) throw latestPackagesReadError;

let updatedPackageCount = 0;
for (const packageRow of latestPackages ?? []) {
  const nextPackage = rewriteAssetUrls(packageRow.content_json);
  if (JSON.stringify(nextPackage) === JSON.stringify(packageRow.content_json)) continue;
  const { error } = await supabase.from('site_packages')
    .update({ content_json: nextPackage, updated_at: new Date().toISOString() })
    .eq('id', packageRow.id);
  if (error) throw error;
  updatedPackageCount += 1;
}

console.log(`Uploaded ${files.length} assets (${totalBytes} bytes) to Supabase Storage.`);
console.log(`Updated CMS content and ${updatedPackageCount} package records.`);
