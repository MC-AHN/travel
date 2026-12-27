import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Headset, Volume2, VolumeX } from 'lucide-react';
import { createWhatsAppHref, getCurrentPageRoute, getSectionHref } from './components/ui/common.jsx';
import Navbar from './components/layout/Navbar.jsx';
import Footer from './components/layout/Footer.jsx';
import { SiteContentProvider, useSiteContent } from './cms/SiteContentContext.jsx';

const GalleryPage = lazy(() => import('./components/pages/GalleryPage.jsx'));
const RegistrationLookupPage = lazy(() => import('./components/pages/RegistrationLookupPage.jsx'));
const HomePage = lazy(() => import('./components/pages/HomePage.jsx'));
const AboutPage = lazy(() => import('./components/pages/AboutPage.jsx'));
const PackagesPage = lazy(() => import('./components/pages/PackagesPage.jsx'));
const Articles = lazy(() => import('./components/sections/Articles.jsx'));
const RegistrationForm = lazy(() => import('./components/sections/RegistrationForm.jsx'));
const AdminPage = lazy(() => import('./components/pages/AdminPage.jsx'));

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

function PageScrollManager({ route }) {
  useEffect(() => {
    const targetId = window.location.hash.slice(1);
    const frame = requestAnimationFrame(() => {
      if (!targetId || ['galeri', 'daftar', 'cek-pendaftaran', 'tentang'].includes(targetId)) {
        window.scrollTo(0, 0);
        return;
      }

      const target = document.getElementById(targetId);
      if (target) target.scrollIntoView();
      else window.scrollTo(0, 0);
    });

    return () => cancelAnimationFrame(frame);
  }, [route]);

  return null;
}

function PublicApp() {
  const { content, packages } = useSiteContent();
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [musicError, setMusicError] = useState(false);
  const [musicAutoplayBlocked, setMusicAutoplayBlocked] = useState(false);
  const [route, setRoute] = useState(getCurrentPageRoute);
  const [welcomePosterOpen, setWelcomePosterOpen] = useState(false);
  const audioRef = useRef(null);
  const posterCloseRef = useRef(null);
  const welcomePosterPackage = packages.find(
    item => item.id === Number(content.welcomePoster?.packageId)
  );
  const welcomePosterImage = welcomePosterPackage?.image;

  useEffect(() => {
    setWelcomePosterOpen(Boolean(welcomePosterImage) && shouldShowWelcomePoster());
  }, [welcomePosterImage]);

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
    const syncPageWithLocation = () => setRoute(getCurrentPageRoute());
    window.addEventListener('hashchange', syncPageWithLocation);
    window.addEventListener('popstate', syncPageWithLocation);

    return () => {
      window.removeEventListener('hashchange', syncPageWithLocation);
      window.removeEventListener('popstate', syncPageWithLocation);
    };
  }, []);

  const renderPage = () => {
    if (route.type === 'gallery') return <GalleryPage />;
    if (route.type === 'registrationLookup') return <main><RegistrationLookupPage /></main>;
    if (route.type === 'registration') return <main><RegistrationForm /></main>;
    if (route.type === 'packages') return <PackagesPage />;
    if (route.type === 'about') return <AboutPage />;
    if (route.type === 'articles') return <Articles variant="page" />;
    if (route.type === 'article') return <Articles variant="detail" articleSlug={route.slug} />;
    if (route.type === 'home') return <HomePage />;
    return <main className="not-found-page">
      <div className="container">
        <h1>Halaman tidak ditemukan.</h1>
        <a className="button button-primary" href={getSectionHref('beranda')}>Kembali ke Beranda</a>
      </div>
    </main>;
  };

  return <>
    <Navbar />
    <Suspense fallback={<main className="page-loading" aria-live="polite">Memuat halaman…</main>}>
      {renderPage()}
      <PageScrollManager route={route} />
    </Suspense>
    <Footer />
    {welcomePosterOpen && welcomePosterImage && <div className="welcome-poster-backdrop" role="presentation">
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
          src={welcomePosterImage}
          alt={welcomePosterPackage.title}
        />
        <p id="welcome-poster-hint">{content.welcomePoster?.message}</p>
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
  if (window.location.pathname.startsWith('/admin')) {
    return <Suspense fallback={<main className="page-loading" aria-live="polite">Memuat halaman…</main>}><AdminPage /></Suspense>;
  }
  return <SiteContentProvider><PublicApp /></SiteContentProvider>;
}
