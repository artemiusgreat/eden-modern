import type { Metadata } from 'next';
import CatalogPage, { type SP } from '@/components/CatalogPage';

export const revalidate = 3600;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { page: pageParam } = await searchParams;
  // Canonical: page 1 is the bare URL, page 2+ self-canonicalizes
  // (same rule as the catalog and category pages).
  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1);
  const canonical = page > 1 ? `/collections/gifts-under-50?page=${page}` : '/collections/gifts-under-50';
  return {
    title: 'Gifts under $50',
    description: 'Thoughtful gifts, all under $50.',
    alternates: { canonical },
  };
}

export default async function GiftsUnder50Page({
  searchParams,
}: {
  searchParams: Promise<SP>;
}) {
  const sp = await searchParams;
  return (
    <CatalogPage
      searchParams={sp}
      basePath="/collections/gifts-under-50"
      presetMaxPrice={50}
      heroTitle="Gifts under $50"
      heroCaption="Thoughtful gifts, all under $50."
      heroCrumbs={[
        { label: 'Home', href: '/' },
        { label: 'Catalog', href: '/catalog' },
        { label: 'Gifts under $50' },
      ]}
    />
  );
}
