import { notFound } from 'next/navigation';
import { getWpPage } from '@/lib/woo';
import InfoPageView from '@/components/InfoPageView';

export const revalidate = 86400;

export async function generateMetadata() {
  const page = await getWpPage('shipping').catch(() => null);
  return { title: page?.title ?? 'Shipping Policy' };
}

export default async function ShippingPage() {
  const page = await getWpPage('shipping').catch(() => null);
  if (!page) notFound();
  return <InfoPageView title={page.title} content={page.content} caption="How we process, ship, and deliver your order." />;
}
