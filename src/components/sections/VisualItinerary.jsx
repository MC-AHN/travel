import React, { useState, useEffect, useRef } from 'react';
import { ArrowDown, Check, ChevronDown, Clock3, Compass, Headphones, MapPin, Menu, Plane, ShieldCheck, Star, Users, X, CalendarDays, BookOpen, Building2, CircleHelp, Globe2, HeartHandshake, Hotel, Luggage, MessageCircle, PlaneTakeoff, Wallet, MapPinned, BadgeCheck, ChevronRight, FileText, Landmark, CircleCheck, Info, Plus, Minus } from 'lucide-react';
import { SectionHeading } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function VisualItinerary() {
  const { content } = useSiteContent();
  const itinerary = content.itinerary;

  return <section className="section itinerary-section" id="itinerary">
    <div className="container">
      <div className="section-heading center">
        <div className="eyebrow"><span /> {itinerary.eyebrow}</div>
        <h2>{itinerary.title.split('\n')[0]}<br /><em>{itinerary.title.split('\n').slice(1).join(' ')}</em></h2>
        <p>{itinerary.description}</p>
      </div>
      <div className="itinerary-track">
        {itinerary.items.map((day, index) => <article className={`itinerary-stop ${index % 2 ? 'reverse' : ''}`} key={`${day.day}-${index}`}>
          <div className="itinerary-photo"><img src={day.image} alt={day.title} loading="lazy" /><span>HARI {day.day}</span></div>
          <div className="itinerary-marker"><span>{String(index + 1).padStart(2, '0')}</span></div>
          <div className="itinerary-copy">
            <span className="itinerary-place"><MapPin size={14} />{day.place}</span>
            <h3>{day.title}</h3>
            <p>{day.description}</p>
          </div>
        </article>)}
      </div>
      <div className="itinerary-foot"><Info size={17} /><span>{itinerary.note}</span></div>
    </div>
  </section>;
}
