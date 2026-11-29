import React from 'react';
import { SectionHeading } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function GuideGallery() {
  const { content } = useSiteContent();
  const guides = content.guides;
  return <section className="guide-gallery-section" aria-label="Galeri mutawif Safar Wisata Madina">
    <div className="container">
      <SectionHeading
        eyebrow={guides.eyebrow}
        title={<>{guides.title.split('\n')[0]}<br /><em>{guides.title.split('\n').slice(1).join(' ')}</em></>}
        text={guides.description}
        center
      />
      <div className="guide-gallery-grid">
        {guides.items.map(({ name, role, image }) => <figure className="guide-gallery-card" key={name} tabIndex={0}>
          <div className="guide-gallery-frame">
            <img src={image} alt={`${name}, ${role}`} loading="lazy" decoding="async" />
          </div>
          <figcaption>
            <strong>{name}</strong>
            <span>{role}</span>
          </figcaption>
        </figure>)}
      </div>
      <p className="guide-gallery-note">{guides.note}</p>
    </div>
  </section>;
}
