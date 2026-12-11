import { bakongDeeplink, orderQr, validBakongLink } from '@/lib/bakong';
import { readBakongLink, shopBakongMode } from '@/lib/bakongShop';
import { SHOP } from '@/lib/shop';

/** On a phone: asks Bakong for a link that opens a bank app with this payment, and goes there. */
export async function GET(request: Request) {
  const url = new URL(request.url), mode = shopBakongMode();
  const link = readBakongLink(url.searchParams.get('id') ?? '', url.searchParams);
  if (mode === 'off' || mode === 'demo' || !validBakongLink(link)) return new Response('Not found', { status: 404 });
  const origin = process.env.APP_URL?.trim().replace(/\/+$/, '') || url.origin;
  const { id, ...query } = link;
  const page = `${origin}/bakong/${id}?${new URLSearchParams(query)}`;
  try {
    return Response.redirect(await bakongDeeplink(orderQr(link).qr, { name: SHOP.name, iconUrl: `${origin}/bakong/khqr.png`, returnUrl: page }), 303);
  } catch (error) {
    console.error('[bakong open]', error instanceof Error ? error.message : error);
    return Response.redirect(`${page}&noapp=1`, 303);
  }
}
