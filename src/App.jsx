import React, { useEffect, useRef, useState } from 'react';
import { Headset, Volume2, VolumeX } from 'lucide-react';
import { createWhatsAppHref, getSiteBasePath, isGalleryPage, isRegistrationPage } from './components/ui/common.jsx';
import Navbar from './components/layout/Navbar.jsx';
import Footer from './components/layout/Footer.jsx';
import GalleryPage from './components/pages/GalleryPage.jsx';
import Hero from './components/sections/Hero.jsx';
import TrustStrip from './components/sections/TrustStrip.jsx';
import Services from './components/sections/Services.jsx';
import Packages from './components/sections/Packages.jsx';
import RegistrationForm from './components/sections/RegistrationForm.jsx';
import DestinationMosaic from './components/sections/DestinationMosaic.jsx';
import About from './components/sections/About.jsx';
import GuideGallery from './components/sections/GuideGallery.jsx';
import Benefits from './components/sections/Benefits.jsx';
import PackageGuide from './components/sections/PackageGuide.jsx';
import VisualItinerary from './components/sections/VisualItinerary.jsx';
import Facilities from './components/sections/Facilities.jsx';
import Preparation from './components/sections/Preparation.jsx';
import Testimonials from './components/sections/Testimonials.jsx';
import Articles from './components/sections/Articles.jsx';
import FAQ from './components/sections/FAQ.jsx';
import ContactBanner from './components/sections/ContactBanner.jsx';
import AdminPage from './components/pages/AdminPage.jsx';
import { SiteContentProvider, useSiteContent } from './cms/SiteContentContext.jsx';

function shouldShowWelcomePoster() {
  try {
    return window.sessionStorage.getItem('safar-welcome-poster-dismissed') !== 'true';
  } catch (error) {
    console.error('Unable to read welcome poster state:', error);
    return true;
  }
}

function rememberWelcomePosterDismissal() {
  try {
    window.sessionStorage.setItem('safar-welcome-poster-dismissed', 'true');
  } catch (error) {
    console.error('Unable to save welcome poster state:', error);
  }
}

function PublicApp() {
  const { content } = useSiteContent();
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [musicError, setMusicError] = useState(false);
  const [musicAutoplayBlocked, setMusicAutoplayBlocked] = useState(false);
  const [galleryPage, setGalleryPage] = useState(isGalleryPage);
  const [registrationPage, setRegistrationPage] = useState(isRegistrationPage);
  const [welcomePosterOpen, setWelcomePosterOpen] = useState(shouldShowWelcomePoster);
  const audioRef = useRef(null);
  const posterCloseRef = useRef(null);

  useEffect(() => {
    if (!welcomePosterOpen) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    posterCloseRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        rememberWelcomePosterDismissal();
        setWelcomePosterOpen(false);
      } else if (event.key === 'Tab') {
        event.preventDefault();
        posterCloseRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [welcomePosterOpen]);

  const startBackgroundMusic = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = false;
    setMusicMuted(false);
    if (!audio.paused) return;
    setMusicError(false);
    setMusicAutoplayBlocked(false);
    try {
      await audio.play();
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      if (error instanceof Error && error.name === 'NotAllowedError') {
        setMusicAutoplayBlocked(true);
        return;
      }
      setMusicError(true);
      console.error('Unable to play background music:', error);
    }
  };

  const toggleBackgroundMusic = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void startBackgroundMusic();
      return;
    }
    audio.muted = !audio.muted;
    setMusicMuted(audio.muted);
  };

  const closePosterAndStartMusic = () => {
    rememberWelcomePosterDismissal();
    setWelcomePosterOpen(false);
    void startBackgroundMusic();
  };

  useEffect(() => {
    const syncPageWithLocation = () => {
      setGalleryPage(isGalleryPage());
      setRegistrationPage(isRegistrationPage());
    };

    window.addEventListener('hashchange', syncPageWithLocation);
    window.addEventListener('popstate', syncPageWithLocation);

    if (isGalleryPage() && (window.location.pathname.endsWith('/galeri') || window.location.search)) {
      window.history.replaceState(null, '', `${getSiteBasePath()}#galeri`);
      syncPageWithLocation();
    }

    return () => {
      window.removeEventListener('hashchange', syncPageWithLocation);
      window.removeEventListener('popstate', syncPageWithLocation);
    };
  }, []);

  useEffect(() => {
    if (galleryPage || registrationPage) {
      window.scrollTo(0, 0);
      return;
    }

    const targetId = decodeURIComponent(window.location.hash.slice(1));
    if (!targetId || targetId === 'galeri') {
      window.scrollTo(0, 0);
      return;
    }

    requestAnimationFrame(() => document.getElementById(targetId)?.scrollIntoView());
  }, [galleryPage, registrationPage]);

  return <>
    <Navbar />
    {galleryPage
      ? <GalleryPage />
      : registrationPage
        ? <main><RegistrationForm /></main>
        : <main><Hero/><TrustStrip/><Services/><Packages/><Benefits/><DestinationMosaic/><About/><GuideGallery/><PackageGuide/><VisualItinerary/><Facilities/><Preparation/><Testimonials/><Articles/><FAQ/><ContactBanner/></main>}
    <Footer />
    {welcomePosterOpen && <div className="welcome-poster-backdrop" role="presentation">
      <section className="welcome-poster-dialog" role="dialog" aria-modal="true" aria-labelledby="welcome-poster-hint">
        <button
          ref={posterCloseRef}
          className="welcome-poster-close"
          type="button"
          onClick={closePosterAndStartMusic}
          aria-label="Tutup poster dan putar musik"
        >
          <span aria-hidden="true">×</span>
        </button>
        <img
          src={content.welcomePoster.image}
          alt={content.welcomePoster.alt}
        />
        <p id="welcome-poster-hint">{content.welcomePoster.message}</p>
      </section>
    </div>}
    <audio
      ref={audioRef}
      loop
      preload="none"
      onPlay={() => { setMusicPlaying(true); setMusicMuted(audioRef.current?.muted ?? false); setMusicError(false); setMusicAutoplayBlocked(false); }}
      onPause={() => setMusicPlaying(false)}
      onError={() => { setMusicPlaying(false); setMusicError(true); console.error('Unable to load background music.'); }}
    >
      <source src={content.site.backgroundMusic} type="audio/mpeg" />
    </audio>
    <button
      className="background-music-toggle"
      type="button"
      onClick={toggleBackgroundMusic}
      aria-pressed={musicPlaying && !musicMuted}
      aria-label={musicError ? 'Coba putar musik lagi' : musicPlaying ? musicMuted ? 'Nyalakan suara musik' : 'Mute musik latar' : musicAutoplayBlocked ? 'Aktifkan musik latar' : 'Putar musik latar'}
    >
      {musicPlaying && !musicMuted ? <Volume2 size={19} /> : <VolumeX size={19} />}
    </button>
    <a
      className="floating-wa"
      href={createWhatsAppHref(content.site.whatsapp, 'Assalamu’alaikum, saya membutuhkan bantuan terkait layanan Safar Wisata Madina. Mohon dibantu.')}
      target="_blank"
      rel="noreferrer"
      aria-label="Chat WhatsApp untuk meminta bantuan"
    ><Headset size={21}/><span>Butuh bantuan?</span></a>
  </>;
}

export default function App() {
  if (window.location.pathname.startsWith('/admin')) return <AdminPage />;
  return <SiteContentProvider><PublicApp /></SiteContentProvider>;
}
