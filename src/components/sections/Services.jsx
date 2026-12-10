import React, { useState, useEffect, useRef } from 'react';
import { ArrowDown, ArrowRight, Check, ChevronDown, Clock3, Compass, Headphones, MapPin, Menu, Plane, ShieldCheck, Star, Users, X, CalendarDays, BookOpen, Building2, CircleHelp, Globe2, HeartHandshake, Hotel, Luggage, MessageCircle, PlaneTakeoff, Wallet, MapPinned, BadgeCheck, ChevronRight, FileText, Landmark, CircleCheck, Info, Plus, Minus } from 'lucide-react';
import { getSectionHref, SectionHeading, WhatsAppLink } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function ServiceJourney() {
  const { content } = useSiteContent();
  const services = content.services;
  return <section className="section journey-section" id="layanan"><div className="container"><div className="section-heading journey-heading"><div><div className="eyebrow"><span/> {services.eyebrow}</div><h2>{services.title.split('\n')[0]}<br/><em>{services.title.split('\n').slice(1).join(' ')}</em></h2><p>{services.description}</p></div></div><div className="journey-grid">{services.items.map((service, index)=><a href={service.href.startsWith('#') ? getSectionHref(service.href.slice(1)) : service.href} className="journey-card" key={`${service.number}-${index}`}><div className="journey-image"><img src={service.image} alt={service.title} loading="lazy"/><span>{service.label}</span><b>{service.number}</b></div><div className="journey-card-copy"><h3>{service.title}</h3><p>{service.description}</p><span className="journey-more">Jelajahi layanan <ArrowRight size={15}/></span></div></a>)}</div></div></section>;
}
