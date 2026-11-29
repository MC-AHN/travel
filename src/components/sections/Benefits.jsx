import React from 'react';
import { ArrowRight } from 'lucide-react';
import { SectionHeading } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function Benefits() {
  const { content } = useSiteContent();
  const benefits = content.benefits;
  return <section className="benefits-section"><div className="container benefits-layout"><SectionHeading eyebrow={benefits.eyebrow} title={<>{benefits.title.split('\n')[0]}<br /><em>{benefits.title.split('\n').slice(1).join(' ')}</em></>} text={benefits.description}/><div className="benefit-list">{benefits.items.map(({ title, description }, index) => <div className="benefit-row" key={`${title}-${index}`}><span className="benefit-number">{String(index + 1).padStart(2, '0')}</span><div><h3>{title}</h3><p>{description}</p></div><ArrowRight className="benefit-arrow" size={19} /></div>)}</div></div></section>;
}
