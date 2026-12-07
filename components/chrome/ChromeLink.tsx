import Link from 'next/link';
import type { CSSProperties, MouseEventHandler, ReactNode } from 'react';
import { linkKind } from '@/lib/cms/site-config';

/** One place that decides how a CMS-managed link renders: client-side route, anchor, or safe external link. */
export default function ChromeLink({ href, newTab, className, style, onClick, children }: {
  href: string; newTab?: boolean; className?: string; style?: CSSProperties; onClick?: MouseEventHandler<HTMLAnchorElement>; children: ReactNode;
}) {
  const kind = linkKind(href);
  const external = kind === 'external' || newTab;
  const rel = external ? 'noopener noreferrer' : undefined;
  const target = external ? '_blank' : undefined;
  if (kind === 'internal' && !newTab) return <Link href={href} className={className} style={style} onClick={onClick}>{children}</Link>;
  return <a href={href} className={className} style={style} onClick={onClick} target={target} rel={rel}>{children}</a>;
}
