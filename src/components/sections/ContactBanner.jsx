import React from 'react';
import { Headphones, HeartHandshake, FileText, MessageCircle } from 'lucide-react';
import { WhatsAppLink } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function ContactBanner() {
  const { content } = useSiteContent();
  const contact = content.contactBanner;

  return <section className="contact-banner" id="konsultasi">
    <div className="contact-banner-image">
      <img src={contact.image} alt={contact.imageAlt ?? 'Safar Wisata Madina'} loading="lazy" />
    </div>
    <div className="container contact-banner-content">
      <div className="contact-banner-copy">
        <div className="eyebrow light"><span /> {contact.eyebrow}</div>
        <h2>{contact.title.split('\n')[0]}<br /><em>{contact.title.split('\n').slice(1).join(' ')}</em></h2>
        <p>{contact.description}</p>
        <WhatsAppLink
          className="button button-gold"
          showArrow={false}
          message="Assalamu’alaikum, saya ingin berkonsultasi mengenai paket perjalanan bersama Safar Wisata Madina. Mohon bantuannya."
        >
          Mulai konsultasi <MessageCircle size={16} />
        </WhatsAppLink>
      </div>
      <div className="contact-visual-card">
        <div className="contact-card-top">
          <img className="contact-brand-symbol" src={content.site.symbol} alt="" />
          <span><strong>SAFAR</strong><small>WISATA MADINA</small></span>
        </div>
        <div className="contact-card-line" />
        <div className="contact-card-row"><span><Headphones size={17} />Konsultasi paket</span><strong>Langsung dengan tim</strong></div>
        <div className="contact-card-row"><span><FileText size={17} />Rincian tertulis</span><strong>Lebih mudah dibandingkan</strong></div>
        <div className="contact-card-row"><span><HeartHandshake size={17} />Pendampingan</span><strong>Sesuai program</strong></div>
        <div className="contact-card-foot">PERJALANAN PENUH MAKNA · SAFAR WISATA MADINA</div>
      </div>
    </div>
  </section>;
}
