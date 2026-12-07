import type { SocialLink } from '@/lib/cms/site-config';
import { SOCIAL_ICONS } from '@/lib/cms/social-icons';

/** A social media button in the same look as the original header menu and footer. */
export default function SocialIconLink({ social, variant }: { social: SocialLink; variant: 'footer' | 'drawer' }) {
  const icon = SOCIAL_ICONS[social.platform];
  const footer = variant === 'footer';
  const size = footer ? 38 : 36;
  const iconSize = footer ? icon.footerSize : icon.drawerSize;
  return (
    <a
      href={social.url} target="_blank" rel="noopener noreferrer" aria-label={icon.label}
      className={footer ? 'social-icon' : undefined}
      style={{
        width: size, height: size, borderRadius: footer ? 9 : 8, background: icon.background, display: 'flex', alignItems: 'center',
        justifyContent: 'center', textDecoration: 'none', flexShrink: 0, ...(icon.border ? { border: icon.border } : {}),
        ...(footer ? { transition: 'transform 0.2s, opacity 0.2s' } : {}),
      }}
    >
      <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d={icon.path} /></svg>
    </a>
  );
}
