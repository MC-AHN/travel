import React from 'react';
import Hero from '../sections/Hero.jsx';
import TrustStrip from '../sections/TrustStrip.jsx';
import Services from '../sections/Services.jsx';
import Packages from '../sections/Packages.jsx';
import PackageGuide from '../sections/PackageGuide.jsx';
import Benefits from '../sections/Benefits.jsx';
import DestinationMosaic from '../sections/DestinationMosaic.jsx';
import VisualItinerary from '../sections/VisualItinerary.jsx';
import Preparation from '../sections/Preparation.jsx';
import Testimonials from '../sections/Testimonials.jsx';
import FAQ from '../sections/FAQ.jsx';
import ContactBanner from '../sections/ContactBanner.jsx';

export default function HomePage() {
  return <main className="home-page">
    <Hero />
    <TrustStrip />
    <Services />
    <Packages />
    <Benefits />
    <DestinationMosaic />
    <PackageGuide />
    <VisualItinerary />
    <Preparation />
    <Testimonials />
    <FAQ />
    <ContactBanner />
  </main>;
}
