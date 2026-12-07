import type { Metadata } from 'next';
import CareerButton from '@/components/CareerButton';
import CareersModals from '@/components/CareersModals';
import JobCards from '@/components/careers/JobCards';
import { getPublishedJobs } from '@/lib/cms/jobs';
import { CSS } from './legacy';

export const metadata: Metadata = {
  "title": "Careers — Diraflow",
  "description": "Join Diraflow and help shape the future of AI training data. We're hiring researchers, engineers, and experts."
};

// Openings come from the CMS. Publishing refreshes this page immediately; this is the safety net.
export const revalidate = 300;

export default async function Page() {
  const { jobs, preview } = await getPublishedJobs();
  return (
    <>
      {CSS && <style dangerouslySetInnerHTML={{ __html: CSS }} />}
<section className="page-head"><div className="page-head-bg"></div><div className="container"><div className="section-label fade-up fade-up-1">Work with us</div><h1 className="fade-up fade-up-2">Help build the <em>future</em><br />of AI training data</h1><p className="fade-up fade-up-3">A small, high-conviction team working on one of the most consequential problems in AI. If you care deeply about quality and want meaningful, lasting work — we'd love to hear from you.</p></div></section>
<section className="block" style={{ background: "var(--bg2)" }}><div className="container"><div className="section-label">Why Diraflow</div><h2 className="section-title" style={{ marginBottom: "3rem" }}>Where <em>quality obsessives</em> do their best work</h2><div className="grid-3"><div className="card card-glow"><div className="card-icon">🎯</div><h3>Meaningful work</h3><p>The data we build today shapes AI models used by millions. Every dataset has real downstream impact on how AI systems reason, behave, and stay safe.</p></div><div className="card card-glow"><div className="card-icon">🌍</div><h3>Remote-first, globally diverse</h3><p>Our team spans four continents. We work asynchronously with thoughtful documentation, and meet in person twice a year.</p></div><div className="card card-glow"><div className="card-icon">📈</div><h3>Real ownership</h3><p>Early-stage means real responsibility. You'll own problems end-to-end, work directly with clients, and have a direct line to leadership on every decision.</p></div><div className="card card-glow"><div className="card-icon">🧠</div><h3>Expert colleagues</h3><p>Work alongside PhDs, former AI lab researchers, and seasoned ML engineers who take their craft seriously and love sharing what they know.</p></div><div className="card card-glow"><div className="card-icon">💰</div><h3>Competitive compensation</h3><p>Salary benchmarked to top-tier tech, equity, learning budget, health coverage, and generous leave. We invest in our people.</p></div><div className="card card-glow"><div className="card-icon">⚖️</div><h3>Safety-first culture</h3><p>We take AI safety seriously at the company level. Ethical considerations are part of every project decision — not an afterthought.</p></div></div></div></section>
<section className="block" id="roles" style={{ background: "var(--bg2)" }}><div className="container"><div className="section-label">Open positions</div><h2 className="section-title" style={{ marginBottom: "3rem" }}>Current <em>openings</em></h2>{preview && <p className="job-tagline" role="status">Preview mode: you are seeing draft jobs that visitors cannot see. <a href={'/api/cms/preview?redirect=' + encodeURIComponent('/careers')}>Exit preview</a></p>}<JobCards jobs={jobs} preview={preview} /><div className="job-card" style={{ borderColor: "#c8922a" }}><h3>Join Our Talent Pool</h3><p className="job-tagline">Remote · All roles · Ongoing</p><p className="job-desc">Not seeing an open role that fits right now? Join our talent pool so we can reach out directly the moment a matching position opens.</p><CareerButton action="talent" className="btn">Join the Talent Pool →</CareerButton></div></div></section>
<CareersModals />

<section className="block"><div className="container-narrow"><div className="section-label">How we hire</div><h2 className="section-title" style={{ marginBottom: "3rem" }}>Our <em>interview process</em></h2><div className="process-list"><div className="process-step"><div className="step-num">01</div><div><h3>Application submission</h3><p>Candidate completes their profile and assessment in one sitting — no separate sign-up required.</p></div></div><div className="process-step"><div className="step-num">02</div><div><h3>Manual review <span style={{ color: "var(--subtle)", fontWeight: "400", fontSize: ".875rem", marginLeft: ".5rem" }}>~1 week</span></h3><p>The Diraflow team reviews assessment answers and resume in detail before reaching a decision.</p></div></div><div className="process-step"><div className="step-num">03</div><div><h3>Evaluation decision</h3><p>Candidates receive their results and clear next steps by email once review is complete.</p></div></div><div className="process-step"><div className="step-num">04</div><div><h3>Interview or onboarding</h3><p>Successful candidates proceed to a short interview or directly into onboarding, depending on the role.</p></div></div></div></div></section>
<section className="block"><div className="cta-band"><p className="eyebrow"><span>✦</span> Join the team</p><h2>Ready to do <em>meaningful work?</em></h2><p>We're building the data infrastructure that powers the next generation of AI. Come help us do it right.</p><div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap", position: "relative", zIndex: "1" }}><a href="#roles" className="btn btn-lg">See open roles →</a>{" "}<a href="https://forms.gle/3r7haD9L9yuwzTgo8" target="_blank" className="btn btn-outline btn-lg">Send an open application →</a></div></div></section>


    </>
  );
}
