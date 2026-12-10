import React, { useEffect } from 'react';
import { BadgeCheck, MapPin } from 'lucide-react';
import { SectionHeading } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';
import { defaultSiteContent } from '../../cms/defaultContent.js';
import About from '../sections/About.jsx';
import GuideGallery from '../sections/GuideGallery.jsx';

function CompanyStory() {
  const { content } = useSiteContent();
  const about = { ...defaultSiteContent.about, ...content.about };

  return <section className="section company-story-section">
    <div className="container">
      <div className="company-story-layout">
        <SectionHeading
          eyebrow={about.storyEyebrow}
          title={<>{about.storyTitle.split('\n')[0]}<br /><em>{about.storyTitle.split('\n').slice(1).join(' ')}</em></>}
          text={about.storyDescription}
        />
        <div className="company-story-copy">
          {about.story.map((paragraph, index) => <p key={`${index}-${paragraph}`}>{paragraph}</p>)}
        </div>
      </div>
      <div className="company-story-facts">
        <div><MapPin size={20} /><span><small>Berbasis di</small><strong>{about.location}</strong></span></div>
        <div><BadgeCheck size={20} /><span><small>Legalitas</small><strong>{about.license}</strong></span></div>
      </div>
    </div>
  </section>;
}

export default function AboutPage() {
  useEffect(() => {
    const body = document.body;
    body.classList.add('about-page-card-stack-active');
    return () => {
      body.classList.remove('about-page-card-stack-active');
    };
  }, []);

  return <main>
    <div className="about-page">
      <About />
      <CompanyStory />
      <GuideGallery />
    </div>
  </main>;
}
