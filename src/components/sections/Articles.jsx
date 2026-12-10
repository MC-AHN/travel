import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Search } from 'lucide-react';
import { getArticleHref, getArticleSlug, getSectionHref } from '../ui/common.jsx';
import { useSiteContent } from '../../cms/SiteContentContext.jsx';

function ArticleDetail({ article }) {
  return <main className="article-page">
    <div className="container">
      <a className="article-back-link" href={getSectionHref('artikel')}><ArrowLeft size={16} /> Kembali ke artikel</a>
      <article className="article-page-detail">
        <header className="article-page-header">
          <div className="eyebrow"><span />{article.tag}</div>
          <h1>{article.title}</h1>
          <div className="article-detail-meta"><BookOpen size={15} />{article.readTime}</div>
          <p>{article.introduction}</p>
        </header>
        <img className="article-page-image" src={article.image} alt="" />
        <div className="article-page-content">
          {article.sections.map(section => <section className="article-detail-section" key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            {section.points && <ul>{section.points.map(point => <li key={point}>{point}</li>)}</ul>}
          </section>)}
          <p className="article-detail-note">Informasi program dapat berubah. Konfirmasikan rincian terbaru kepada penyelenggara perjalanan sebelum mendaftar.</p>
          <a className="button button-primary" href={getSectionHref('konsultasi')}>Tanyakan kepada tim Safar Wisata Madina <ArrowRight size={16} /></a>
        </div>
      </article>
    </div>
  </main>;
}

function ArticleCard({ article, index, listView = false }) {
  return <article className={`article-card${listView ? ' article-list-card' : ''}`}>
    <a className="article-image" href={getArticleHref(article)} aria-label={`Baca artikel: ${article.title}`}>
      <img src={article.image} alt="" loading="lazy" />
      {!listView && <>
        <span>{article.tag}</span>
        <b>{String(index + 1).padStart(2, '0')}</b>
      </>}
    </a>
    <div className="article-copy">
      <div className="article-meta"><span><BookOpen size={13} />{article.readTime}</span>{!listView && <span>Jurnal Safar</span>}</div>
      <h3><a href={getArticleHref(article)}>{article.title}</a></h3>
      <p>{article.description}</p>
      <a className="article-more" href={getArticleHref(article)}>Baca artikel <ArrowRight size={15} /></a>
    </div>
  </article>;
}

export default function Articles({ variant = 'preview', articleSlug }) {
  const { content } = useSiteContent();
  const articles = content.articles.items;
  const [activeCategory, setActiveCategory] = useState('Semua');
  const [query, setQuery] = useState('');

  if (variant === 'detail') {
    const article = articles.find(item => getArticleSlug(item) === articleSlug);
    if (!article) return <main className="article-page"><div className="container article-not-found">
      <h1>Artikel tidak ditemukan.</h1>
      <a className="button button-primary" href={getSectionHref('artikel')}>Kembali ke daftar artikel <ArrowRight size={16} /></a>
    </div></main>;
    return <ArticleDetail article={article} />;
  }

  const isFullPage = variant === 'page';
  const categories = ['Semua', ...new Set(articles.map(article => article.tag).filter(Boolean))];
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleArticles = isFullPage
    ? articles.filter(article => {
      const matchesCategory = activeCategory === 'Semua' || article.tag === activeCategory;
      const searchableText = `${article.title} ${article.description} ${article.tag}`.toLocaleLowerCase();
      return matchesCategory && searchableText.includes(normalizedQuery);
    })
    : articles.slice(0, 2);
  const formatCategory = category => category.toLocaleLowerCase().replace(/\b\w/g, character => character.toLocaleUpperCase());

  return <main className="articles-page"><section className={`section editorial-section${isFullPage ? ' editorial-page-section' : ''}`} id="artikel">
    <div className="container">
      {isFullPage ? <>
        <header className="article-index-heading">
          <h1>Artikel</h1>
          <p>{content.articles.description}</p>
        </header>
        <div className="article-index-controls">
          <div className="article-category-tabs" role="group" aria-label="Kategori artikel">
            {categories.map(category => <button
              className={activeCategory === category ? 'active' : ''}
              type="button"
              aria-pressed={activeCategory === category}
              key={category}
              onClick={() => setActiveCategory(category)}
            >{category === 'Semua' ? category : formatCategory(category)}</button>)}
          </div>
          <label className="article-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              aria-label="Cari artikel"
              placeholder="Cari artikel"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </label>
        </div>
        <div className="article-list-heading">
          <h2>{formatCategory(activeCategory)}</h2>
          <span>{visibleArticles.length} artikel</span>
        </div>
      </> : <div className="editorial-head">
        <div className="section-heading">
          <div className="eyebrow"><span /> {content.articles.eyebrow}</div>
          <h2>{content.articles.title.split('\n')[0]}<br /><em>{content.articles.title.split('\n').slice(1).join(' ')}</em></h2>
          <p>{content.articles.description}</p>
        </div>
        <a className="text-link" href={getSectionHref('artikel')}>Lihat semua artikel <ArrowRight size={16} /></a>
      </div>}
      <div className={`editorial-grid${isFullPage ? ' editorial-page-grid' : ''}`} aria-live="polite">
        {visibleArticles.map((article, index) => <ArticleCard article={article} index={index} listView={isFullPage} key={getArticleSlug(article)} />)}
        {visibleArticles.length === 0 && <p className="editorial-empty">{articles.length === 0 ? 'Artikel baru akan segera hadir.' : 'Tidak ada artikel yang sesuai dengan pencarian.'}</p>}
      </div>
      {!isFullPage && articles.length > visibleArticles.length && <div className="article-preview-link">
        <a className="button button-primary" href={getSectionHref('artikel')}>Jelajahi semua artikel <ArrowRight size={16} /></a>
      </div>}
    </div>
  </section></main>;
}
