const allowedPackageCategories = new Set(['Umrah', 'Hotel', 'Haji', 'Wisata']);

export function parseJsonValue(value) {
  return typeof value === 'string' ? JSON.parse(value) : value;
}

export function validatePackageContent(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { error: 'Data paket harus berupa objek.' };
  }
  const packageItem = structuredClone(value);
  if (typeof packageItem.title !== 'string' || !packageItem.title.trim() || packageItem.title.length > 200) {
    return { error: 'Nama paket wajib diisi dan maksimal 200 karakter.' };
  }
  if (!allowedPackageCategories.has(packageItem.category)) {
    return { error: 'Kategori paket tidak valid.' };
  }
  if (typeof packageItem.departure !== 'string' || packageItem.departure.length > 100) {
    return { error: 'Kota keberangkatan tidak valid.' };
  }
  if (typeof packageItem.image !== 'string' || !isSafePublicUrl(packageItem.image)) {
    return { error: 'Gambar paket harus memakai file lokal atau URL HTTPS.' };
  }
  if (packageItem.category === 'Umrah') {
    const price = Number(String(packageItem.price ?? '').replace(/\D/g, ''));
    if (!Number.isSafeInteger(price) || price < 1 || price > 999_999_999_999) {
      return { error: 'Harga paket Umrah tidak valid.' };
    }
  }
  return { value: packageItem };
}

export function validateSiteContent(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { error: 'Konten situs harus berupa objek.' };
  }
  let serialized;
  try {
    serialized = JSON.stringify(value);
  } catch {
    return { error: 'Konten situs tidak dapat diproses.' };
  }
  if (Buffer.byteLength(serialized, 'utf8') > 2 * 1024 * 1024) {
    return { error: 'Konten situs melebihi batas ukuran 2 MB.' };
  }
  const errors = [];
  let nodeCount = 0;
  const visit = (item, path = '') => {
    nodeCount += 1;
    if (nodeCount > 10_000) {
      if (nodeCount === 10_001) errors.push('Konten situs memiliki terlalu banyak elemen.');
      return;
    }
    if (path.split('.').length > 32) {
      errors.push('Struktur konten situs terlalu dalam.');
      return;
    }
    if (typeof item === 'string') {
      if (item.length > 20_000) errors.push(`${path} terlalu panjang.`);
      const key = path.split('.').at(-1)?.toLowerCase() ?? '';
      if (
        ['image', 'src', 'poster', 'video', 'logo', 'symbol', 'backgroundmusic'].includes(key) &&
        item.length > 0 &&
        !isSafePublicUrl(item)
      ) errors.push(`${path} harus memakai file lokal atau URL HTTPS.`);
      if (key === 'href' && item.length > 0 && !item.startsWith('#') && !isSafePublicUrl(item)) {
        errors.push(`${path} harus berupa tautan lokal atau URL HTTPS.`);
      }
      return;
    }
    if (Array.isArray(item)) {
      if (item.length > 200) errors.push(`${path} memuat terlalu banyak item.`);
      item.forEach((child, index) => visit(child, `${path}.${index}`));
      return;
    }
    if (item && typeof item === 'object') {
      for (const [key, child] of Object.entries(item)) visit(child, path ? `${path}.${key}` : key);
    }
  };
  visit(value);
  if (typeof value.site?.whatsapp !== 'string' || !/^\d{8,15}$/.test(value.site.whatsapp)) {
    errors.push('Nomor WhatsApp admin harus berupa 8–15 digit.');
  }
  if (errors.length > 0) return { error: errors[0] };
  return { value };
}

export function isValidDriveFileUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return false;
    if (url.hostname === 'drive.google.com') {
      return /^\/file\/d\/[A-Za-z0-9_-]+(?:\/|$)/.test(url.pathname)
        || (url.pathname === '/open' && /^[A-Za-z0-9_-]+$/.test(url.searchParams.get('id') ?? ''));
    }
    if (url.hostname === 'docs.google.com') {
      return /^\/(?:document|spreadsheets|presentation|drawings)\/d\/[A-Za-z0-9_-]+(?:\/|$)/.test(url.pathname);
    }
  } catch {
    return false;
  }
  return false;
}

export function isSafePublicUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return false;
  if (/^\/(?:assets|uploads|api\/uploads)\//.test(value)) return !value.includes('..');
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}
