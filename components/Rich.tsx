import type { ReactNode } from 'react';

/**
 * Renders text that may contain <em>, <strong> and <br> and nothing else, as real React elements (never raw HTML).
 * Anything that is not one of those three tags is shown as plain text, so content can never inject markup or scripts.
 * Unbalanced tags are repaired instead of breaking the page.
 */
export function renderRich(text: string): ReactNode[] {
  type Frame = { tag: 'em' | 'strong' | null; children: ReactNode[] };
  const stack: Frame[] = [{ tag: null, children: [] }];
  let key = 0;
  const close = () => {
    const f = stack.pop() as Frame;
    stack[stack.length - 1].children.push(f.tag === 'em' ? <em key={key++}>{f.children}</em> : <strong key={key++}>{f.children}</strong>);
  };
  for (const tok of text.split(/(<\/?(?:em|strong)>|<br\s*\/?>)/i)) {
    const t = tok.toLowerCase();
    if (t === '<em>' || t === '<strong>') stack.push({ tag: t === '<em>' ? 'em' : 'strong', children: [] });
    else if (t === '</em>' || t === '</strong>') { if (stack.length > 1 && stack[stack.length - 1].tag === t.slice(2, -1)) close(); }
    else if (/^<br/.test(t)) stack[stack.length - 1].children.push(<br key={key++} />);
    else if (tok) stack[stack.length - 1].children.push(tok);
  }
  while (stack.length > 1) close();
  return stack[0].children;
}

export default function Rich({ text }: { text: string }) {
  return <>{renderRich(text)}</>;
}
