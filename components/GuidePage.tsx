import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { marked, type Token } from 'marked';
import Link from 'next/link';
import { CopyButton } from '@/components/CopyButton';

const anchor = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The guides are our own files in this project, so their HTML is safe to show. */
function Block({ token }: { token: Token }) {
  if (token.type === 'code') return <div className="code"><CopyButton text={token.text} /><pre tabIndex={0}><code>{token.text}</code></pre></div>;
  if (token.type === 'blockquote') return <div className="message"><p>{token.text}</p><CopyButton text={token.text} /></div>;
  const html = { __html: marked.parser([token]) };
  return <div className={token.type === 'table' ? 'table' : undefined} dangerouslySetInnerHTML={html} />;
}

const GUIDES = [
  { name: 'ABA PayWay', href: '/docs', file: 'ABA-PAYWAY-GUIDE.md' },
  { name: 'Bakong', href: '/docs/bakong', file: 'BAKONG-GUIDE.md' },
] as const;

interface Props {
  guide: (typeof GUIDES)[number]['name'];
  /** Pictures to show in a part, by its link name. */
  before?: Record<string, React.ReactNode>;
  after?: Record<string, React.ReactNode>;
}

/** One guide, one payment system. The copy button copies only the guide on this page. */
export async function GuidePage({ guide: name, before = {}, after = {} }: Props) {
  const { file } = GUIDES.find((g) => g.name === name)!;
  const guide = await readFile(path.join(process.cwd(), 'docs', file), 'utf8');
  let heading = '';
  const intro: Token[] = [];
  const sections: Array<{ title: string; id: string; tokens: Token[] }> = [];
  for (const token of marked.lexer(guide)) {
    if (token.type === 'space') continue;
    if (token.type === 'heading' && token.depth === 1) heading = token.text;
    else if (token.type === 'heading' && token.depth === 2) {
      const title = token.text.replace(/^\d+\.\s*/, '');
      sections.push({ title, id: anchor(title), tokens: [] });
    } else (sections.at(-1)?.tokens ?? intro).push(token);
  }
  return (
    <>
      <nav aria-label="Payment system" className="guides">
        {GUIDES.map((g) => <Link key={g.name} href={g.href} aria-current={g.name === name ? 'page' : undefined}>{g.name}</Link>)}
      </nav>
      <div className="docs">
        <nav aria-label="Guide" className="toc">
          <ul>{sections.map((section) => <li key={section.id}><a href={`#${section.id}`}>{section.title}</a></li>)}</ul>
        </nav>
        <article>
          <div className="docsHead"><h1>{heading}</h1><CopyButton text={guide} label={`Copy ${name} for Claude`} /></div>
          {intro.map((token, i) => <Block key={i} token={token} />)}
          {sections.map((section) => (
            <section key={section.id} id={section.id}>
              <h2>{section.title}</h2>
              {before[section.id]}
              {section.tokens.map((token, i) => <Block key={i} token={token} />)}
              {after[section.id]}
            </section>
          ))}
        </article>
      </div>
    </>
  );
}
