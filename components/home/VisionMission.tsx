import type { VisionMissionContent } from '@/lib/cms/homepage-spec';
import { TitleText } from './parts';

const dots = <div className="vm-dots"><span></span><span></span><span></span></div>;

export default function VisionMission({ c }: { c: VisionMissionContent }) {
  return (
    <section className="vision-mission-section"><div className="container">
      <div className="vm-header">
        {c.label && <div className="section-label" style={{ justifyContent: 'center' }}>{c.label}</div>}
        <h2 className="section-title" style={{ textAlign: 'center', marginBottom: '0' }}><TitleText t={c.title} /></h2>
      </div>
      <div className="vm-grid">
        <div className="vm-card vm-vision">
          <div className="vm-icon"><svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="16" cy="16" r="6" stroke="currentColor" strokeWidth="2"></circle><path d="M16 4C16 4 8 10 8 16C8 22 16 28 16 28C16 28 24 22 24 16C24 10 16 4 16 4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"></path><path d="M4 16H8M24 16H28M16 4V8M16 24V28" stroke="currentColor" strokeWidth="2" strokeLinecap="round"></path></svg></div>
          {c.vision.label && <div className="vm-label">{c.vision.label}</div>}
          <h3>{c.vision.heading}</h3>{c.vision.body && <p>{c.vision.body}</p>}{dots}
        </div>
        <div className="vm-divider"></div>
        <div className="vm-card vm-mission">
          <div className="vm-icon"><svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M16 4L20 12L28 13.5L22 20L23.5 28L16 24L8.5 28L10 20L4 13.5L12 12L16 4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"></path></svg></div>
          {c.mission.label && <div className="vm-label">{c.mission.label}</div>}
          <h3>{c.mission.heading}</h3>{c.mission.body && <p>{c.mission.body}</p>}{dots}
        </div>
      </div>
      {c.pillars.length > 0 && (
        <div className="vm-pillars">
          {c.pillars.map((p, i) => <div className="vm-pillar" key={i}>{p.icon && <div className="vm-pillar-icon">{p.icon}</div>}<div className="vm-pillar-label">{p.label}</div></div>)}
        </div>
      )}
    </div></section>
  );
}
