'use client';
import type { Member } from '@/lib/admin/auth';
import type { TabId } from '@/lib/admin/tabs';
import Dashboard from './Dashboard';
import HomepageManager from './cms/HomepageManager';
import IndustriesManager from './cms/IndustriesManager';
import PagesManager from './cms/PagesManager';
import SolutionsManager from './cms/SolutionsManager';
import JobsManager from './cms/JobsManager';
import SiteSettingsManager from './cms/SiteSettingsManager';
import MediaLibrary from './cms/MediaLibrary';

/** React implementations of migrated tabs. Add a case here and set `native: true` for the tab in lib/admin/tabs.ts. */
export function NativeView({ tab, member, go, openApp }: { tab: TabId; member: Member; go: (tab: TabId) => void; openApp: (id: string) => void }) {
  switch (tab) {
    case 'dashboard': return <Dashboard member={member} go={go} openApp={openApp} />;
    case 'homepage': return <HomepageManager />;
    case 'solutions': return <SolutionsManager />;
    case 'industries': return <IndustriesManager />;
    case 'pages': return <PagesManager />;
    case 'jobs': return <JobsManager />;
    case 'site': return <SiteSettingsManager />;
    case 'media': return <MediaLibrary />;
    default: return <div className="adm-empty">The {tab} page has not been migrated yet.</div>;
  }
}
