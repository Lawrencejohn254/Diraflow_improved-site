'use client';
import { useCallback, useRef, useState } from 'react';
import { SETTING_KEYS, SETTING_LABEL, type SettingKey } from '@/lib/cms/site-config';
import SettingEditor from './SettingEditor';
import { AnnouncementForm, FooterForm, NavigationForm, SiteForm } from './SettingsForms';
import './cms.css';

const HELP: Record<SettingKey, string> = {
  site: 'Name, logo, contact details and social links. Used in the header, mobile menu and footer.',
  navigation: 'The header menu, the header button and the mobile menu.',
  footer: 'The footer description, link columns and the bottom bar.',
  announcement: 'A message strip at the top of every page, for news or notices. Can be scheduled.',
};

/** Admin → Website → Site settings. One section at a time; each has its own draft and publish. */
export default function SiteSettingsManager() {
  const [section, setSection] = useState<SettingKey>('site');
  const dirty = useRef(false);
  const onDirty = useCallback((d: boolean) => { dirty.current = d; }, []);
  const go = (k: SettingKey) => {
    if (k === section) return;
    if (dirty.current && !window.confirm('Leave this section without saving your changes?')) return;
    dirty.current = false; setSection(k);
  };
  return (
    <div className="cms-wrap">
      <div className="cms-tabs" role="tablist" aria-label="Site settings sections">
        {SETTING_KEYS.map(k => (
          <button key={k} type="button" role="tab" aria-selected={section === k} className={'cms-tab' + (section === k ? ' cms-tab-on' : '')} onClick={() => go(k)}>{SETTING_LABEL[k]}</button>
        ))}
      </div>
      <p className="cms-hint" style={{ margin: '0 0 1rem' }}>{HELP[section]} Changes stay private as a draft until you publish.</p>
      {section === 'site' && <SettingEditor key="site" settingKey="site" onDirtyChange={onDirty}>{(v, set) => <SiteForm value={v} set={set} />}</SettingEditor>}
      {section === 'navigation' && <SettingEditor key="navigation" settingKey="navigation" onDirtyChange={onDirty}>{(v, set) => <NavigationForm value={v} set={set} />}</SettingEditor>}
      {section === 'footer' && <SettingEditor key="footer" settingKey="footer" onDirtyChange={onDirty}>{(v, set) => <FooterForm value={v} set={set} />}</SettingEditor>}
      {section === 'announcement' && <SettingEditor key="announcement" settingKey="announcement" onDirtyChange={onDirty}>{(v, set) => <AnnouncementForm value={v} set={set} />}</SettingEditor>}
    </div>
  );
}
