import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { BakongPay } from '@/components/BakongPay';
import { demoPaidProof, expiresAt, orderQr, validBakongLink } from '@/lib/bakong';
import { readBakongLink, shopBakongMode } from '@/lib/bakongShop';
import { SHOP } from '@/lib/shop';

export default async function Bakong({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params;
  const search = new URLSearchParams(await searchParams);
  const link = readBakongLink(id, search), mode = shopBakongMode();
  if (mode === 'off' || !validBakongLink(link)) notFound();
  const { qr, name } = orderQr(link);
  const level = mode === 'demo' ? 'H' : 'M';
  return (
    <BakongPay
      id={id} amount={link.a} currency={link.c} name={name || SHOP.name} query={new URLSearchParams({ ...link }).toString()}
      qr={await QRCode.toDataURL(qr, { errorCorrectionLevel: level, margin: 0, width: 720 })}
      download={await QRCode.toDataURL(qr, { errorCorrectionLevel: level, margin: 4, width: 900 })}
      expires={expiresAt(link)} demoProof={mode === 'demo' ? demoPaidProof(link) : ''} noApp={search.has('noapp')}
    />
  );
}
