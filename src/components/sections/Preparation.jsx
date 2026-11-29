import React from 'react';
import { BookOpen, ChevronRight } from 'lucide-react';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function Preparation() {
  const { content } = useSiteContent();
  const preparation = content.preparation;
  return <section className="section preparation-section" id="persiapan"><div className="container prep-layout"><div className="prep-copy"><div className="eyebrow"><span/> {preparation.eyebrow}</div><h2>{preparation.title}</h2><p>{preparation.description}</p><div className="prep-image"><img src={preparation.image} alt={preparation.imageAlt} loading="lazy"/><span><BookOpen size={17}/> Tahapan menuju keberangkatan</span></div></div><div className="prep-steps">{preparation.items.map((item, index)=><div className="prep-step" key={`${item.title}-${index}`}><div className="prep-step-num">{String(index + 1).padStart(2, '0')}</div><div><h3>{item.title}</h3><p>{item.description}</p></div><ChevronRight size={18}/></div>)}</div></div></section>;
}
