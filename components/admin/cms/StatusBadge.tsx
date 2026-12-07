import { CMS_STATUS_LABEL, isLive, type CmsStatus } from '@/lib/cms/types';

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** One consistent status indicator for every content type. */
export default function StatusBadge({ status, scheduledAt }: { status: CmsStatus; scheduledAt?: string | null }) {
  const due = status === 'scheduled' && isLive(status, scheduledAt ?? null);
  const label = due ? 'Live (scheduled)' : status === 'scheduled' && scheduledAt ? `Scheduled · ${when(scheduledAt)}` : CMS_STATUS_LABEL[status];
  return <span className={`cms-badge cms-badge-${due ? 'published' : status}`}>{label}</span>;
}
