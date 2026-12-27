function getSupabaseUrl() {
  if (typeof process !== 'undefined' && process.env?.SUPABASE_URL) {
    return process.env.SUPABASE_URL;
  }
  return import.meta.env?.VITE_SUPABASE_URL ?? '';
}

export function resolveBundledAsset(value) {
  if (typeof value !== 'string' || !value.startsWith('/assets/')) return value;
  const supabaseUrl = getSupabaseUrl().replace(/\/+$/, '');
  if (!supabaseUrl) return value;
  const objectPath = value.slice(1).split('/').map(encodeURIComponent).join('/');
  return `${supabaseUrl}/storage/v1/object/public/site-media/${objectPath}`;
}

export function rewriteBundledAssetUrls(value) {
  if (typeof value === 'string') return resolveBundledAsset(value);
  if (Array.isArray(value)) return value.map(rewriteBundledAssetUrls);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, rewriteBundledAssetUrls(child)])
    );
  }
  return value;
}

export function resolveMedia(value, folder, extension) {
  if (!value) return '';
  if (value.startsWith('/') || /^https:\/\//i.test(value)) return resolveBundledAsset(value);
  return resolveBundledAsset(`/assets/${folder}/${value}.${extension}`);
}
