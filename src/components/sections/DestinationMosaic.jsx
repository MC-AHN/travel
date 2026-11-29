import React from 'react';
import { ArrowRight } from 'lucide-react';
import { getGalleryHref } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function DestinationMosaic() {
  const { content } = useSiteContent();
  const destination = content.destination;
  return <section className="destination-section" id="destinasi">
    <div className="container destination-inner">
      <div className="destination-heading">
        <div className="eyebrow light"><span /> {destination.eyebrow}</div>
        <h2>{destination.title}</h2>
        <p>{destination.description}</p>
        <a className="button button-gold" href={getGalleryHref()}>Lihat Galeri <ArrowRight size={16} /></a>
      </div>
      <div className="destination-collage">
        {destination.items.map((item, index) => <figure className={index === 0 ? 'destination-large' : `destination-small${index === 2 ? ' destination-ibadah' : ''}`} key={`${item.title}-${index}`}>
          <img src={item.image} alt={item.alt} loading="lazy" decoding="async" />
          <figcaption>
            <span>{String(index + 1).padStart(2, '0')}</span>
            <strong>{item.title}</strong>
            <small>{item.description}</small>
          </figcaption>
        </figure>)}
      </div>
    </div>
  </section>;
}
