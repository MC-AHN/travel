import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export const WA_NUMBER = '6282375101979';

export function getSiteBasePath() {
  const pathname = window.location.pathname;
  const pagePath = pathname.match(/^(.*?\/)(?:daftar|cek-pendaftaran|galeri|paket|tentang|artikel)(?:\/.*)?\/?$/);
  if (pagePath) return pagePath[1] || '/';
  if (pathname.endsWith('/index.html')) return pathname.slice(0, -'index.html'.length) || '/';
  if (pathname.endsWith('/')) return pathname;
  return pathname.slice(0, pathname.lastIndexOf('/') + 1) || '/';
}

export function getPageHref(page) {
  const path = page === 'beranda' ? '' : page;
  return `${getSiteBasePath()}${path}`;
}

export function getRegistrationLookupHref() {
  return getPageHref('cek-pendaftaran');
}

export function getRegistrationLookupUrl() {
  return new URL(getRegistrationLookupHref(), window.location.origin).toString();
}

export function getGalleryHref() {
  return getPageHref('galeri');
}

export function getSectionHref(section) {
  const basePath = getSiteBasePath();
  const pageLinks = {
    beranda: basePath,
    layanan: `${basePath}tentang#layanan`,
    paket: `${basePath}paket`,
    daftar: `${basePath}daftar`,
    'cek-pendaftaran': `${basePath}cek-pendaftaran`,
    panduan: `${basePath}paket#panduan`,
    tentang: `${basePath}tentang`,
    artikel: `${basePath}artikel`,
    konsultasi: `${basePath}tentang#konsultasi`,
    persiapan: `${basePath}paket#persiapan`,
    destinasi: `${basePath}galeri`
  };
  return pageLinks[section] ?? `${basePath}#${section}`;
}

export function getArticleSlug(article) {
  return article.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getArticleHref(article) {
  return `${getPageHref('artikel')}/${getArticleSlug(article)}`;
}

export function getCurrentPageRoute() {
  const basePath = getSiteBasePath();
  const baseWithoutTrailingSlash = basePath === '/' ? '' : basePath.slice(0, -1);
  const pathname = window.location.pathname.slice(baseWithoutTrailingSlash.length) || '/';
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  const queryPage = new URLSearchParams(window.location.search).get('page');
  const legacyHashRoutes = {
    '#galeri': 'gallery',
    '#daftar': 'registration',
    '#cek-pendaftaran': 'registrationLookup',
    '#tentang': 'about'
  };
  const legacyRoute = legacyHashRoutes[window.location.hash];

  if (queryPage === 'galeri' || legacyRoute === 'gallery') return { type: 'gallery' };
  if (legacyRoute === 'registration') return { type: 'registration' };
  if (legacyRoute === 'registrationLookup') return { type: 'registrationLookup' };
  if (legacyRoute === 'about') return { type: 'about' };
  if (normalizedPath === '/' || normalizedPath === '/index.html') return { type: 'home' };
  if (normalizedPath === '/daftar') return { type: 'registration' };
  if (normalizedPath === '/cek-pendaftaran') return { type: 'registrationLookup' };
  if (normalizedPath === '/galeri') return { type: 'gallery' };
  if (normalizedPath === '/paket') return { type: 'packages' };
  if (normalizedPath === '/tentang') return { type: 'about' };
  if (normalizedPath === '/artikel') return { type: 'articles' };

  const articleMatch = normalizedPath.match(/^\/artikel\/([^/]+)$/);
  if (articleMatch) return { type: 'article', slug: articleMatch[1] };
  return { type: 'notFound' };
}

export function createWhatsAppHref(phone, message) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function WhatsAppLink({ children = 'Konsultasi via WhatsApp', className = 'button button-primary', showArrow = true, message = 'Assalamu’alaikum, saya ingin berkonsultasi tentang layanan Safar Wisata Madina. Mohon dibantu.' }) {
  const { content } = useSiteContent();
  return <a className={className} href={createWhatsAppHref(content.site.whatsapp, message)} target="_blank" rel="noreferrer">{children}{showArrow && <ArrowRight size={17} />}</a>;
}

export function SectionHeading({ eyebrow, title, text, center = false }) {
  return <div className={`section-heading ${center ? 'center' : ''}`}><div className="eyebrow"><span />{eyebrow}</div><h2>{title}</h2>{text && <p>{text}</p>}</div>;
}
