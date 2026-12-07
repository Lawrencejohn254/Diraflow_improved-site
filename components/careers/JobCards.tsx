import CareerButton from '@/components/CareerButton';
import { jobAcceptsApplications, type CmsJob } from '@/lib/cms/job-types';
import { isLive } from '@/lib/cms/types';

const day = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The open-positions list on /careers. Same markup and classes as before, fed from the CMS. */
export default function JobCards({ jobs, preview }: { jobs: CmsJob[]; preview: boolean }) {
  if (jobs.length === 0) {
    return (
      <div className="job-card">
        <h3>No open positions right now</h3>
        <p className="job-desc">We have no open roles at the moment. Join our talent pool below and we will reach out when a matching role opens.</p>
      </div>
    );
  }
  return <>{jobs.map(job => <JobCard key={job.id} job={job} preview={preview} />)}</>;
}

function JobCard({ job, preview }: { job: CmsJob; preview: boolean }) {
  const live = isLive(job.status, job.scheduled_at);
  const open = jobAcceptsApplications(job);
  const tagline = [job.tagline, open && job.application_deadline ? `Apply by ${day(job.application_deadline)}` : null].filter(Boolean).join(' · ');
  return (
    <div className="job-card" id={job.slug}>
      <h3>{job.title}</h3>
      {tagline && <p className="job-tagline">{tagline}</p>}
      {job.summary && <p className="job-desc">{job.summary}</p>}
      {(job.responsibilities.length > 0 || job.requirements.length > 0) && (
        <div className="job-card-grid">
          {job.responsibilities.length > 0 && <div><h4>Responsibilities</h4><ul>{job.responsibilities.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
          {job.requirements.length > 0 && <div><h4>Requirements</h4><ul>{job.requirements.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
        </div>
      )}
      {preview && !live ? (
        <p className="job-tagline"><strong>Preview only:</strong> this job is {job.status} and visitors cannot see it.</p>
      ) : open ? (
        <CareerButton action={{ jobId: job.id }} className="btn">{job.assessment.length > 0 ? 'Start Assessment →' : 'Apply now →'}</CareerButton>
      ) : (
        <>
          <p className="job-tagline"><strong>Applications are closed for this role.</strong></p>
          <CareerButton action="talent" className="btn btn-outline">Join the talent pool →</CareerButton>
        </>
      )}
    </div>
  );
}
