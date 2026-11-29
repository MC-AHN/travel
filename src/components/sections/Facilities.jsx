import React from 'react';
import { SectionHeading } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function Facilities() {
  const { content } = useSiteContent();
  const facilities = content.facilities;
  return <section className="section facilities-section"><div className="container"><SectionHeading eyebrow={facilities.eyebrow} title={<>{facilities.title.split('\n')[0]}<br /><em>{facilities.title.split('\n').slice(1).join(' ')}</em></>} text={facilities.description}/><div className="facility-grid">{facilities.items.map((item, index) => <div className="facility-card" key={`${item.title}-${index}`}><span>{String(index + 1).padStart(2, '0')}</span><h3>{item.title}</h3><p>{item.description}</p></div>)}</div></div></section>;
}
