'use client';
import { useEffect, useState } from 'react';

/** The small ring and time left, as on ABA's payment page. */
export function Countdown({ minutes }: { minutes: number }) {
  const [left, setLeft] = useState(minutes * 60);
  useEffect(() => {
    const end = Date.now() + minutes * 60_000;
    const timer = setInterval(() => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [minutes]);
  return (
    <span className="scTime">
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" stroke="#dfe7ea" /><circle cx="10" cy="10" r="8" stroke="#10bad2" pathLength="1" strokeDasharray={`${left / (minutes * 60)} 1`} transform="rotate(-90 10 10)" /></svg>
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
    </span>
  );
}
