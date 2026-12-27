import React from 'react';
import { ArrowRight, Clock3, Headset, MapPin } from 'lucide-react';
import { getArticleHref, getGalleryHref, getSectionHref, WhatsAppLink } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function Footer() {
  const { content } = useSiteContent();
  const site = content.site;
  const highlights = [
    {
      label: 'TENTANG KAMI',
      title: 'Kenali Safar Wisata Madina',
      href: getSectionHref('tentang')
    },
    {
      label: 'GALERI',
      title: 'Foto dan video perjalanan',
      href: getGalleryHref()
    },
    ...(content.articles.items[0] ? [{
      label: 'ARTIKEL TERBARU',
      title: content.articles.items[0].title,
      href: getArticleHref(content.articles.items[0])
    }] : [])
  ];

  return <footer className="footer" id="kontak">
    <div className="container footer-main">
      <div className="footer-brand">
        <a className="brand brand-light" href={getSectionHref('beranda')} aria-label="Safar Wisata Madina beranda">
          <img className="brand-symbol" src={site.symbol} alt="" />
          <span className="brand-text"><strong>{site.name.split(' ')[0]}</strong><small>{site.name.split(' ').slice(1).join(' ')}</small></span>
        </a>
        <p>{site.tagline}</p>
        <WhatsAppLink className="footer-wa" message="Assalamu’alaikum, saya ingin menghubungi tim Safar Wisata Madina untuk menanyakan informasi layanan. Mohon dibantu.">Hubungi tim kami</WhatsAppLink>
      </div>
      <div className="footer-col">
        <h4>Informasi</h4>
        <a href={getSectionHref('paket')}>Katalog Paket</a>
        <a href={getSectionHref('tentang')}>Tentang Kami</a>
        <a href={getGalleryHref()}>Galeri</a>
        <a href={getSectionHref('artikel')}>Artikel</a>
      </div>
      <div className="footer-contact-highlights">
        <div className="footer-contact">
          <h4>Kontak</h4>
          <p><MapPin size={16}/> {site.address}</p>
          <p><Headset size={16}/><a href={`tel:+${site.whatsapp}`}>{site.phoneDisplay}</a></p>
          <p><Clock3 size={16}/> {site.openingHours}</p>
        </div>
        <div className="footer-highlights">
          <h4>Jelajahi Safar</h4>
          {highlights.map(item => <a className="footer-highlight" href={item.href} key={item.label}>
            <span><small>{item.label}</small><strong>{item.title}</strong></span>
            <ArrowRight size={15} aria-hidden="true" />
          </a>)}
        </div>
      </div>
    </div>
    <div className="container footer-bottom">
      <span>© {new Date().getFullYear()} {site.name}</span>
      <a className="footer-admin-link" href="/admin">Login admin</a>
      <a href={getSectionHref('beranda')}>Kembali ke atas ↑</a>
    </div>
  </footer>;
}
