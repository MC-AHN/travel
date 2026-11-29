import React, { useState, useEffect, useRef } from 'react';
import { ArrowDown, ArrowRight, Check, ChevronDown, Clock3, Compass, Headphones, MapPin, Menu, Plane, ShieldCheck, Star, Users, X, CalendarDays, BookOpen, Building2, CircleHelp, Globe2, HeartHandshake, Hotel, Luggage, MessageCircle, PlaneTakeoff, Wallet, MapPinned, BadgeCheck, ChevronRight, FileText, Landmark, CircleCheck, Info, Plus, Minus } from 'lucide-react';
import { SectionHeading, WhatsAppLink } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function FAQ() {
  const { content } = useSiteContent();
  const faq = content.faq;
  const [open, setOpen] = useState(0);
  return <section className="section faq-section" id="faq"><div className="container faq-layout"><div className="faq-aside"><div className="eyebrow"><span/> {faq.eyebrow}</div><h2>{faq.title.split('\n')[0]}<br/><em>{faq.title.split('\n').slice(1).join(' ')}</em></h2><p>{faq.description}</p><div className="faq-help"><span><CircleHelp size={21}/></span><div><strong>Masih ada pertanyaan?</strong><small>Tim kami dapat membantu menjelaskan pilihan paket.</small><WhatsAppLink className="faq-wa" message="Assalamu’alaikum, saya memiliki pertanyaan seputar paket dan perjalanan umrah. Mohon bantuannya.">Tanya melalui WhatsApp <ArrowRight size={14}/></WhatsAppLink></div></div></div><div className="faq-list">{faq.items.map(({ question, answer },i)=><div className={`faq-item ${open===i?'is-open':''}`} key={`${question}-${i}`}><button className="faq-question" onClick={()=>setOpen(open===i?-1:i)} aria-expanded={open===i}><span><small>0{i+1}</small>{question}</span>{open===i?<Minus size={18}/>:<Plus size={18}/>}</button>{open===i&&<div className="faq-answer"><p>{answer}</p></div>}</div>)}</div></div></section>;
}
