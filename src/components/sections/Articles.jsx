import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

function ArticleDetail({ article, onClose }) {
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
      const focusable = [...modalRef.current.querySelectorAll('a[href], button:not([disabled])')];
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
  }, [onClose]);

  return <div className="article-detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <article className="article-detail-modal" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="article-detail-title" tabIndex={-1}>
      <button ref={closeRef} type="button" className="article-detail-close" onClick={onClose} aria-label="Tutup artikel">×</button>
      <div className="article-detail-media"><img className="article-detail-image" src={article.image} alt="" /></div>
      <div className="article-detail-content">
        <div className="eyebrow"><span />{article.tag}</div>
        <h2 id="article-detail-title">{article.title}</h2>
        <div className="article-detail-meta"><BookOpen size={15} />{article.readTime}</div>
        <p className="article-detail-intro">{article.introduction}</p>
        {article.sections.map(section => <section className="article-detail-section" key={section.heading}>
          <h3>{section.heading}</h3>
          {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          {section.points && <ul>{section.points.map(point => <li key={point}>{point}</li>)}</ul>}
        </section>)}
        <p className="article-detail-note">Informasi program dapat berubah. Konfirmasikan rincian terbaru kepada penyelenggara perjalanan sebelum mendaftar.</p>
        <a className="button button-primary" href="#konsultasi" onClick={onClose}>Tanyakan kepada tim Safar Wisata Madina <ArrowRight size={16} /></a>
      </div>
    </article>
  </div>;
}

export default function Editorial() {
  const { content } = useSiteContent();
  const articles = content.articles.items;
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [articlePage, setArticlePage] = useState(0);
  const closeArticle = () => setSelectedArticle(null);
  const articlesPerPage = 2;
  const pageCount = Math.max(1, Math.ceil(articles.length / articlesPerPage));
  const visibleArticles = articles.slice(
    articlePage * articlesPerPage,
    (articlePage + 1) * articlesPerPage
  );

  return <section className="section editorial-section" id="artikel"><div className="container">
    <div className="editorial-head">
      <div className="section-heading">
        <div className="eyebrow"><span/> {content.articles.eyebrow}</div>
        <h2>{content.articles.title.split('\n')[0]}<br/><em>{content.articles.title.split('\n').slice(1).join(' ')}</em></h2>
        <p>{content.articles.description}</p>
      </div>
      <a className="text-link" href="#konsultasi">Minta panduan dari tim <ArrowRight size={16}/></a>
    </div>
    <div className={`editorial-grid${visibleArticles.length === 1 ? ' single-article' : ''}`} aria-live="polite">{visibleArticles.map((article, index) => {
      const articleNumber = articlePage * articlesPerPage + index + 1;
      return <article className="article-card" key={article.title}>
      <button type="button" className="article-image" onClick={() => setSelectedArticle(article)} aria-label={`Baca artikel: ${article.title}`}>
        <img src={article.image} alt="" loading="lazy"/><span>{article.tag}</span><b>0{articleNumber}</b>
      </button>
      <div className="article-copy">
        <div className="article-meta"><span><BookOpen size={13}/>{article.readTime}</span><span>Jurnal Safar</span></div>
        <h3><button type="button" className="article-title-button" onClick={() => setSelectedArticle(article)}>{article.title}</button></h3>
        <p>{article.description}</p>
        <button type="button" className="article-more" onClick={() => setSelectedArticle(article)}>Baca artikel <ArrowRight size={15}/></button>
      </div>
    </article>;
    })}{articles.length === 0 && <p className="editorial-empty">Artikel baru akan segera hadir.</p>}</div>
    <nav className="article-pagination" aria-label="Navigasi artikel">
      <button type="button" onClick={() => setArticlePage(0)} disabled={articlePage === 0} aria-label="Kembali ke artikel sebelumnya">
        <ArrowLeft size={16}/> Sebelumnya
      </button>
      <span aria-live="polite">Halaman {articlePage + 1} dari {pageCount}</span>
      <button type="button" onClick={() => setArticlePage(pageCount - 1)} disabled={articlePage === pageCount - 1} aria-label="Lanjut ke artikel berikutnya">
        Berikutnya <ArrowRight size={16}/>
      </button>
    </nav>
    {selectedArticle && <ArticleDetail article={selectedArticle} onClose={closeArticle} />}
  </div></section>;
}
