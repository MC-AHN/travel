import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Image, Play, X } from 'lucide-react';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

function GalleryModal({ item, onClose }) {
  const modalRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !modalRef.current) return;
      const focusable = [...modalRef.current.querySelectorAll('button, video[controls]')];
      if (!focusable.length) return;
      if (event.shiftKey && document.activeElement === focusable[0]) {
        event.preventDefault();
        focusable.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === focusable.at(-1)) {
        event.preventDefault();
        focusable[0].focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [item, onClose]);

  return createPortal(<div className="gallery-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="gallery-modal" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby={`gallery-modal-title-${item.id}`} tabIndex={-1}>
      <button ref={closeRef} type="button" className="gallery-modal-close" onClick={onClose} aria-label="Tutup media"><X size={22} /></button>
      <div className="gallery-modal-media">
        {item.type === 'video'
          ? <video src={item.src} controls playsInline preload="metadata" poster={item.poster} />
          : <img src={item.src} alt={item.alt} />}
      </div>
      <div className="gallery-modal-caption">
        <span>{item.type === 'video' ? 'VIDEO' : 'FOTO'}</span>
        <h2 id={`gallery-modal-title-${item.id}`}>{item.title}</h2>
        <p>{item.description}</p>
      </div>
    </section>
  </div>, document.body);
}

export default function GalleryPage() {
  const { content } = useSiteContent();
  const galleryItems = content.gallery.items;
  const [filter, setFilter] = useState('Semua');
  const [selectedItem, setSelectedItem] = useState(null);
  const filters = ['Semua', 'Foto', 'Video'];
  const visibleItems = filter === 'Semua'
    ? galleryItems
    : galleryItems.filter(item => item.type === (filter === 'Foto' ? 'photo' : 'video'));
  const closeModal = useCallback(() => setSelectedItem(null), []);

  return <main className="gallery-page">
    <section className="gallery-page-hero">
      <div className="container">
        <div className="eyebrow light"><span /> {content.gallery.eyebrow}</div>
        <h1>{content.gallery.title.split('\n')[0]}<br /><em>{content.gallery.title.split('\n').slice(1).join(' ')}</em></h1>
        <p>{content.gallery.description}</p>
      </div>
    </section>
    <section className="gallery-page-content">
      <div className="container">
        <div className="gallery-page-heading">
          <div>
            <span className="eyebrow"><span /> DOKUMENTASI PERJALANAN</span>
            <h2>{content.gallery.listTitle}</h2>
          </div>
          <div className="gallery-filters" role="group" aria-label="Filter galeri">
            {filters.map(option => <button
              key={option}
              type="button"
              aria-pressed={filter === option}
              className={filter === option ? 'is-active' : ''}
              onClick={() => setFilter(option)}
            >
              {option}
            </button>)}
          </div>
        </div>
        <div className="gallery-grid" aria-live="polite">
          {visibleItems.map(item => <button
            className="gallery-card"
            type="button"
            key={item.id}
            onClick={() => setSelectedItem(item)}
            aria-label={`${item.type === 'video' ? 'Putar video' : 'Lihat foto'}: ${item.title}`}
          >
            <span className="gallery-card-media">
              <img src={item.type === 'video' ? item.poster : item.src} alt={item.type === 'photo' ? item.alt : ''} loading="lazy" decoding="async" />
              {item.type === 'video'
                ? <span className="gallery-card-play" aria-hidden="true"><Play size={21} fill="currentColor" /></span>
                : <span className="gallery-card-photo" aria-hidden="true"><Image size={17} /></span>}
            </span>
            <span className="gallery-card-copy">
              <small>{item.type === 'video' ? 'VIDEO' : 'FOTO'}</small>
              <strong>{item.title}</strong>
            </span>
          </button>)}
        </div>
      </div>
    </section>
    {selectedItem && <GalleryModal item={selectedItem} onClose={closeModal} />}
  </main>;
}
