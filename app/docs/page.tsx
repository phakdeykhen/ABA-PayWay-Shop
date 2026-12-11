import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { marked, type Token } from 'marked';
import type { Metadata } from 'next';
import { CopyButton } from '@/components/CopyButton';
import { LogoPanels, PaymentFlow } from '@/components/DocsVisuals';
import { MobileFlow } from '@/components/MobileFlow';

export const metadata: Metadata = { title: 'ABA PayWay guide' };

const anchor = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The guide is our own file in this project, so its HTML is safe to show. */
function Block({ token }: { token: Token }) {
  if (token.type === 'code') return <div className="code"><CopyButton text={token.text} /><pre tabIndex={0}><code>{token.text}</code></pre></div>;
  if (token.type === 'blockquote') return <div className="message"><p>{token.text}</p><CopyButton text={token.text} /></div>;
  const html = { __html: marked.parser([token]) };
  return <div className={token.type === 'table' ? 'table' : undefined} dangerouslySetInnerHTML={html} />;
}

export default async function Docs() {
  const guide = await readFile(path.join(process.cwd(), 'docs', 'ABA-PAYWAY-GUIDE.md'), 'utf8');
  const intro: Token[] = [];
  const sections: Array<{ title: string; id: string; tokens: Token[] }> = [];
  for (const token of marked.lexer(guide)) {
    if (token.type === 'space' || (token.type === 'heading' && token.depth === 1)) continue;
    if (token.type === 'heading' && token.depth === 2) {
      const title = token.text.replace(/^\d+\.\s*/, '');
      sections.push({ title, id: anchor(title), tokens: [] });
    } else (sections.at(-1)?.tokens ?? intro).push(token);
  }
  return (
    <div className="docs">
      <nav aria-label="Guide" className="toc">
        <ul>{sections.map((section) => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}</ul>
      </nav>
      <article>
        <div className="docsHead"><h1>ABA PayWay guide</h1><CopyButton text={guide} label="Copy all for Claude" /></div>
        {intro.map((token, i) => <Block key={i} token={token} />)}
        {sections.map((section) => (
          <section key={section.id} id={section.id}>
            <h2>{section.title}</h2>
            {section.id === 'mobile-payment' && <MobileFlow />}
            {section.tokens.map((token, i) => <Block key={i} token={token} />)}
            {section.id === 'choose-the-right-api' && <PaymentFlow />}
            {section.id.startsWith('design-rules') && <LogoPanels />}
          </section>
        ))}
      </article>
    </div>
  );
}
