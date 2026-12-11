import type { Metadata } from 'next';
import { LogoPanels, PaymentFlow } from '@/components/DocsVisuals';
import { GuidePage } from '@/components/GuidePage';
import { MobileFlow, WebsiteFlow } from '@/components/MobileFlow';

export const metadata: Metadata = { title: 'ABA PayWay guide' };

export default function PayWayDocs() {
  return (
    <GuidePage
      guide="ABA PayWay"
      before={{ 'mobile-payment': <MobileFlow /> }}
      after={{ 'choose-the-right-api': <><PaymentFlow /><h3>What the customer sees on a website</h3><WebsiteFlow /></>, 'design-rules-merchant-integration-guidelines-v2': <LogoPanels /> }}
    />
  );
}
