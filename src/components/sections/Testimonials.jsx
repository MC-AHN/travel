import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function Testimonials() {
  const { content } = useSiteContent();
  const { testimonials } = content;
  const [active, setActive] = useState(0);
  const item = testimonials.items[active];

  return <section className="testimonial-section"><div className="container testimonial-grid">
    <div className="testimonial-intro">
      <div className="eyebrow light"><span /> {testimonials.eyebrow}</div>
      <h2>{testimonials.title.split('\n')[0]}<br /><em>{testimonials.title.split('\n').slice(1).join(' ')}</em></h2>
      <p>{testimonials.description}</p>
    </div>
    <div className="testimonial-quote-wrap">
      <div className="quote-card">
        <div className="quote-mark">“</div>
        <div className="stars" aria-label="Testimoni pelanggan">{Array.from({ length: 5 }, (_, index) => <Star key={index} fill="currentColor" />)}</div>
        <blockquote>{item.quote}</blockquote>
        <div className="quote-author"><span className="author-avatar">{item.name.charAt(0)}</span><span><strong>{item.name}</strong><small>{item.meta}</small></span></div>
      </div>
    </div>
    <div className="testimonial-controls">
      <button type="button" onClick={() => setActive((active + testimonials.items.length - 1) % testimonials.items.length)} aria-label="Testimoni sebelumnya">←</button>
      <button type="button" onClick={() => setActive((active + 1) % testimonials.items.length)} aria-label="Testimoni berikutnya">→</button>
      <span>0{active + 1} <i>/</i> 0{testimonials.items.length}</span>
    </div>
  </div></section>;
}
