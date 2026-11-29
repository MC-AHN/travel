import React, { useState, useEffect, useRef } from 'react';
import { ArrowDown, Check, ChevronDown, Clock3, Compass, Headset, MapPin, Menu, Plane, ShieldCheck, Star, Users, X, CalendarDays, BookOpen, Building2, CircleHelp, Globe2, HeartHandshake, Hotel, Luggage, MessageCircle, PlaneTakeoff, Wallet, MapPinned, BadgeCheck, ChevronRight, FileText, Landmark, CircleCheck, Info, Plus, Minus } from 'lucide-react';
import { getGalleryHref, getSectionHref, SectionHeading, WhatsAppLink } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function Footer() {
  const { content } = useSiteContent();
  const site = content.site;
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
        <h4>Jelajahi</h4>
        <a href={getSectionHref('paket')}>Paket Umrah</a>
        <a href={getSectionHref('paket')}>Paket Haji</a>
        <a href={getSectionHref('paket')}>Paket Wisata</a>
        <a href={getSectionHref('tentang')}>Tentang Kami</a>
        <a href={getGalleryHref()}>Galeri</a>
      </div>
      <div className="footer-col">
        <h4>Informasi</h4>
        <a href={getSectionHref('konsultasi')}>Hubungi Kami</a>
        <a href={getSectionHref('paket')}>Katalog Paket</a>
      </div>
      <div className="footer-col footer-contact">
        <h4>Kontak</h4>
        <p><MapPin size={16}/> {site.address}</p>
        <p><Headset size={16}/><a href={`tel:+${site.whatsapp}`}>{site.phoneDisplay}</a></p>
        <p><Clock3 size={16}/> {site.openingHours}</p>
      </div>
    </div>
    <div className="container footer-bottom">
      <span>© {new Date().getFullYear()} {site.name}</span>
      <span>{site.footerNote}</span>
      <a href={getSectionHref('beranda')}>Kembali ke atas ↑</a>
    </div>
  </footer>;
}
