'use client';
import { useSyncExternalStore } from 'react';
import type { AnnouncementSettings } from '@/lib/cms/site-config';
import ChromeLink from './ChromeLink';
import './chrome.css';

const KEY = 'diraflow:announcement-dismissed';
const listeners = new Set<() => void>();
let inMemory: string | null = null;   // used when the browser blocks storage

const subscribe = (cb: () => void) => { listeners.add(cb); window.addEventListener('storage', cb); return () => { listeners.delete(cb); window.removeEventListener('storage', cb); }; };
const read = () => { try { return localStorage.getItem(KEY) ?? inMemory; } catch { return inMemory; } };

/** Changing the text or link makes a dismissed banner appear again for everyone. */
function bannerId(a: AnnouncementSettings): string {
  let h = 5381; const s = `${a.text}|${a.link_url}|${a.starts_at ?? ''}`;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return String(h);
}

export default function AnnouncementBar({ a }: { a: AnnouncementSettings }) {
  const id = bannerId(a);
  const dismissedId = useSyncExternalStore(subscribe, read, () => null);
  if (a.dismissible && dismissedId === id) return null;

  const dismiss = () => {
    inMemory = id;
    try { localStorage.setItem(KEY, id); } catch { /* storage blocked: stays dismissed for this visit */ }
    listeners.forEach(l => l());
  };

  return (
    <div className={`cms-announce cms-announce-${a.tone}`} role="region" aria-label="Announcement">
      <p>
        {a.text}
        {a.link_url && a.link_label && <> <ChromeLink href={a.link_url}>{a.link_label}</ChromeLink></>}
      </p>
      {a.dismissible && <button type="button" onClick={dismiss} aria-label="Dismiss announcement">✕</button>}
    </div>
  );
}
