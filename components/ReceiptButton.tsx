'use client';
import { SHOP } from '@/lib/shop';

/** "Download Receipt" on ABA's Success screen. Draws a picture in the browser; nothing is sent anywhere. */
export function ReceiptButton({ id, amount, code, codeName, demo }: { id: string; amount: string; code: string; codeName: string; demo: boolean }) {
  const download = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 800; canvas.height = 900;
    const draw = canvas.getContext('2d')!;
    const text = (value: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign, weight = 400) => {
      draw.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      draw.fillStyle = color; draw.textAlign = align;
      draw.fillText(value, x, y, 700);
    };
    draw.fillStyle = '#fff'; draw.fillRect(0, 0, 800, 900);
    text(SHOP.name, 400, 120, 46, '#005e7b', 'center', 700);
    text('Receipt', 400, 175, 30, '#5d6b74', 'center');
    text(amount, 400, 320, 84, '#333c42', 'center', 700);
    text('Paid', 400, 375, 34, '#3db049', 'center', 600);
    [['Order', id], [codeName, code], ['Receipt made', new Date().toLocaleString('en-GB')]].forEach(([name, value], i) => {
      draw.fillStyle = '#d5dcdf'; draw.fillRect(50, 450 + i * 90, 700, 2);
      text(name, 50, 508 + i * 90, 30, '#5d6b74', 'left');
      text(value, 750, 508 + i * 90, 30, '#333c42', 'right', 600);
    });
    if (demo) text('DEMO: NOT A REAL PAYMENT', 400, 820, 36, '#b42318', 'center', 700);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `receipt-${id}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    });
  };
  return <button type="button" className="button ghost wide" onClick={download}>Download Receipt</button>;
}
