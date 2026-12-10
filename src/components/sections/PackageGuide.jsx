import React, { useRef, useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, Check, Hotel, Wallet } from 'lucide-react';
import { getSectionHref } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function PackageGuide() {
  const { content } = useSiteContent();
  const guide = content.packageGuide;
  const [active, setActive] = useState('budget');
  const tabsRef = useRef(null);
  const tabs = guide.items.map(({ id, title }) => [id, title]);
  const item = guide.items.find(entry => entry.id === active) ?? guide.items[0];
  const icons = { wallet: Wallet, hotel: Hotel, calendar: CalendarDays };
  const ItemIcon = icons[item.icon] ?? Wallet;
  const handleTabKeyDown = (event) => {
    const currentIndex = tabs.findIndex(([id]) => id === active);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    else return;
    event.preventDefault();
    const [nextId] = tabs[nextIndex];
    setActive(nextId);
    tabsRef.current?.querySelectorAll('[role="tab"]')[nextIndex]?.focus();
  };
  return <section className="section guide-section" id="panduan"><div className="container"><div className="guide-layout"><div className="guide-visual"><img src={guide.image} alt={guide.alt} loading="lazy"/><div className="guide-note"><span className="guide-note-icon"><BookOpen size={20}/></span><span><strong>{guide.noteTitle}</strong><small>{guide.noteDescription}</small></span></div><div className="guide-vertical">PERSIAPAN YANG LEBIH TERARAH</div></div><div className="guide-content"><div className="eyebrow"><span/> {guide.eyebrow}</div><h2>{guide.title}</h2><p className="guide-lead">{guide.description}</p><div className="guide-tabs" ref={tabsRef} role="tablist" aria-label="Panduan memilih paket" onKeyDown={handleTabKeyDown}>{tabs.map(([id,label])=><button key={id} id={`guide-tab-${id}`} type="button" role="tab" aria-selected={active===id} aria-controls="guide-tab-panel" tabIndex={active===id?0:-1} onClick={()=>setActive(id)} className={active===id?'guide-tab active':'guide-tab'}>{label}</button>)}</div><div className="guide-detail" id="guide-tab-panel" role="tabpanel" aria-labelledby={`guide-tab-${active}`} key={active}><div className="guide-detail-icon" aria-hidden="true"><ItemIcon /></div><ul>{item.points.map((point, index)=><li key={`${point}-${index}`}><Check size={16}/>{point}</li>)}</ul></div><a className="button button-primary" href={getSectionHref('konsultasi')}>Diskusikan kebutuhan <ArrowRight size={16}/></a></div></div></div></section>;
}
