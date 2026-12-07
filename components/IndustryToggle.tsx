'use client';
import { useRouter } from 'next/navigation';

/** "See more details" button on each industry card: opens that industry's detail page (or its own page, if the card has a link). */
export default function IndustryToggle({ href, label }: { href: string; label: string }) {
  const router = useRouter();
  return (
    <button type="button" className="industry-toggle" aria-expanded="false" onClick={() => router.push(href)}>
      {label} <span className="industry-toggle-arrow">→</span>
    </button>
  );
}
