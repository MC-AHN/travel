import React from 'react';
import { UsersRound } from 'lucide-react';
import { SectionHeading } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

export default function About() {
  const { content } = useSiteContent();
  const about = content.about;
  return <section className="about-section about-profile-section" id="tentang">
    <div className="container about-profile">
      <div className="about-profile-intro">
        <div className="about-profile-visual about-profile-visual-poster">
          <img
            src={about.image}
            alt={about.imageAlt}
            loading="lazy"
            decoding="async"
          />
        </div>
        <div className="about-profile-copy">
          <SectionHeading
            eyebrow={about.eyebrow}
            title={<>{about.title.split('\n')[0]}<br /><em>{about.title.split('\n').slice(1).join(' ')}</em></>}
          />
          <p>{about.description}</p>
          <div className="about-profile-founder">
            <span className="about-profile-founder-mark" aria-hidden="true"><UsersRound size={18} /></span>
            <span><strong>{about.founder}</strong><small>{about.founderDescription}</small></span>
          </div>
        </div>
      </div>
    </div>
  </section>;
}
