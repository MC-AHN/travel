import React, { useState, useEffect, useRef } from 'react';
import { ArrowDown, ArrowRight, Check, ChevronDown, Clock3, Compass, Headphones, MapPin, Menu, Plane, ShieldCheck, Star, Users, X, CalendarDays, BookOpen, Building2, CircleHelp, Globe2, HeartHandshake, Hotel, Luggage, MessageCircle, PlaneTakeoff, Wallet, MapPinned, BadgeCheck, ChevronRight, FileText, Landmark, CircleCheck, Info, Plus, Minus } from 'lucide-react';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function TrustStrip() {
  const { content } = useSiteContent();
  const icons = { shield: ShieldCheck, book: BookOpen, heart: HeartHandshake, headset: Headphones };
  return <section className="trust-strip"><div className="container trust-grid">{content.trust.items.map(item => {
    const Icon = icons[item.icon] ?? ShieldCheck;
    return <div className="trust-item" key={item.title}><span className="trust-icon"><Icon /></span><span><strong>{item.title}</strong><small>{item.description}</small></span></div>;
  })}</div></section>;
}
