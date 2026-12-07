import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import RootShell from '@/components/RootShell';
import { SiteHeader } from '@/components/SiteChrome';
import SiteFooter from '@/components/SiteFooter';
import { getSiteConfig } from '@/lib/cms/site';
import { formatCopyright } from '@/lib/cms/site-config';
import './styles.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://diraflowai.com'),
  title: { default: 'Diraflow — Premium Training Data for AI', template: '%s' },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Brand, menu, footer and banner are managed in Admin → Website → Site settings (falls back to built-in defaults).
  const { site, navigation, footer, announcement, preview } = await getSiteConfig();
  const copyright = formatCopyright(footer.copyright, new Date().getFullYear());
  return (
    <RootShell>
      {preview && (
        <div role="status" style={{ background: '#fff4d6', color: '#5c4400', padding: '.5rem 1rem', textAlign: 'center', fontSize: '.85rem' }}>
          Preview mode: drafts are visible to you only. <a href={'/api/cms/preview?redirect=' + encodeURIComponent('/')}>Exit preview</a>
        </div>
      )}
      <SiteHeader site={site} navigation={navigation} announcement={announcement} copyright={copyright} />
      {children}
      <SiteFooter site={site} footer={footer} copyright={copyright} />
    </RootShell>
  );
}
