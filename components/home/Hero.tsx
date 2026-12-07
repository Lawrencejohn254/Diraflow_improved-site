import { Fragment } from 'react';
import CountUp from '@/components/CountUp';
import ChromeLink from '@/components/chrome/ChromeLink';
import type { HeroContent } from '@/lib/cms/homepage-spec';

export default function Hero({ c }: { c: HeroContent }) {
  const hasAccent = !!(c.headline_em || c.headline_highlight);
  return (
    <>
      <section className="hero">
        {c.video_sources.length > 0 && (
          <div className="hero-video-wrap">
            <video className="hero-video" autoPlay muted loop playsInline>
              {c.video_sources.map(src => <source key={src} src={src} type="video/mp4" />)}
            </video>
            <div className="hero-video-overlay"></div>
          </div>
        )}
        <div className="hero-bg"></div><div className="hero-grid"></div><div className="hero-orb hero-orb-1"></div><div className="hero-orb hero-orb-2"></div>
        <div className="container">
          <h1 className="fade-up fade-up-1">
            {c.headline_start}{hasAccent && <br />}
            {c.headline_em && <em>{c.headline_em}</em>}{c.headline_em && c.headline_highlight && ' '}
            {c.headline_highlight && <span className="highlight">{c.headline_highlight}</span>}
          </h1>
          {c.description && <p className="hero-desc fade-up fade-up-2">{c.description}</p>}
          {(c.primary_cta.text || c.secondary_cta.text) && (
            <div className="hero-actions fade-up fade-up-3">
              {c.primary_cta.text && <ChromeLink href={c.primary_cta.href} className="btn btn-lg">{c.primary_cta.text}</ChromeLink>}{' '}
              {c.secondary_cta.text && <ChromeLink href={c.secondary_cta.href} className="btn-ghost btn">{c.secondary_cta.text}</ChromeLink>}
            </div>
          )}
          {c.stats.length > 0 && (
            <div className="hero-stats fade-up fade-up-4">
              {c.stats.map((s, i) => (
                <div className="hero-stat" key={i}>
                  <div className="val"><CountUp target={s.target} prefix={s.prefix} suffix={s.suffix} decimals={s.decimals} /></div>
                  <div className="lbl">{s.label}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      {c.ticker.length > 0 && (
        <div className="ticker-wrap"><div className="ticker-track">
          {c.ticker.map((t, i) => <Fragment key={i}><span className="ticker-item">{t}</span>{' '}</Fragment>)}
          <span aria-hidden="true" style={{ display: 'contents' }}>{c.ticker.map((t, i) => <Fragment key={i}><span className="ticker-item">{t}</span>{' '}</Fragment>)}</span>
        </div></div>
      )}
    </>
  );
}
