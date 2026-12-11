'use client';
import { useState } from 'react';

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [state, setState] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState('Copied'); } catch { setState('Could not copy'); }
    setTimeout(() => setState(''), 2000);
  };
  return <button type="button" className="copy" onClick={copy} aria-live="polite">{state || label}</button>;
}
