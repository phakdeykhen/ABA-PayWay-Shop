import type { Metadata } from 'next';
import { LogoPanels, PaymentFlow } from '@/components/DocsVisuals';
import { GuidePage } from '@/components/GuidePage';
import { MobileFlow } from '@/components/MobileFlow';

export const metadata: Metadata = { title: 'ABA PayWay guide' };

export default function PayWayDocs() {
  return (
    <GuidePage
      guide="ABA PayWay"
      before={{ 'mobile-payment': <MobileFlow /> }}
      after={{ 'choose-the-right-api': <PaymentFlow />, 'design-rules-merchant-integration-guidelines-v2': <LogoPanels /> }}
    />
  );
}
