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

export function validateArticleContent(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { error: 'Data artikel harus berupa objek.' };
  }
  const article = structuredClone(value);
  for (const [field, label, maximum] of [
    ['tag', 'Kategori', 80],
    ['title', 'Judul', 200],
    ['description', 'Ringkasan', 1000],
    ['image', 'Gambar', 2048],
    ['readTime', 'Durasi baca', 60],
    ['introduction', 'Pembuka', 5000]
  ]) {
    if (typeof article[field] !== 'string' || !article[field].trim() ||
      article[field].length > maximum || (field === 'image' && !isSafePublicUrl(article[field]))) {
      return { error: `Kolom ${label} artikel tidak valid.` };
    }
  }
  if (!Array.isArray(article.sections) || article.sections.length > 30) {
    return { error: 'Artikel harus memiliki maksimal 30 bagian.' };
  }
  for (const section of article.sections) {
    if (!section || typeof section !== 'object' || Array.isArray(section) ||
      typeof section.heading !== 'string' || !section.heading.trim() || section.heading.length > 200 ||
      !Array.isArray(section.paragraphs) || section.paragraphs.length > 30 ||
      section.paragraphs.some(paragraph => typeof paragraph !== 'string' || paragraph.length > 5000) ||
      (section.points !== undefined && (!Array.isArray(section.points) ||
        section.points.length > 50 ||
        section.points.some(point => typeof point !== 'string' || point.length > 1000)))) {
      return { error: 'Struktur bagian artikel tidak valid.' };
    }
  }
  return { value: article };
}

export function validateGalleryItem(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { error: 'Data galeri harus berupa objek.' };
  }
  const item = structuredClone(value);
  if (!['photo', 'video'].includes(item.type)) {
    return { error: 'Jenis media galeri harus berupa foto atau video.' };
  }
  if (typeof item.title !== 'string' || !item.title.trim() || item.title.length > 200) {
    return { error: 'Judul galeri wajib diisi dan maksimal 200 karakter.' };
  }
  if (typeof item.description !== 'string' || item.description.length > 1000) {
    return { error: 'Deskripsi galeri maksimal 1.000 karakter.' };
  }
  if (typeof item.src !== 'string' || !isSafePublicUrl(item.src)) {
    return { error: 'File media galeri harus memakai file lokal atau URL HTTPS.' };
  }
  if (item.type === 'video' && (typeof item.poster !== 'string' || !isSafePublicUrl(item.poster))) {
    return { error: 'Video galeri harus memiliki gambar sampul yang valid.' };
  }
  if (item.type === 'photo') {
    if (item.alt !== undefined && (typeof item.alt !== 'string' || item.alt.length > 300)) {
      return { error: 'Teks alternatif foto maksimal 300 karakter.' };
    }
    item.alt = item.alt?.trim() || item.title.trim();
    delete item.poster;
  }
  return {
    value: {
      ...(typeof item.id === 'string' ? { id: item.id } : {}),
      type: item.type,
      title: item.title.trim(),
      description: item.description.trim(),
      src: item.src,
      ...(item.type === 'photo' ? { alt: item.alt } : { poster: item.poster })
    }
  };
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
