import React from 'react';
import Packages from '../sections/Packages.jsx';
import VisualItinerary from '../sections/VisualItinerary.jsx';
import Facilities from '../sections/Facilities.jsx';
import Preparation from '../sections/Preparation.jsx';
import ContactBanner from '../sections/ContactBanner.jsx';

export default function PackagesPage() {
  return <main>
    <Packages variant="catalogue" />
    <VisualItinerary />
    <Facilities />
    <Preparation />
    <ContactBanner />
  </main>;
}
