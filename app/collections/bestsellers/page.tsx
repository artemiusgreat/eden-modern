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
  const canonical = page > 1 ? `/collections/bestsellers?page=${page}` : '/collections/bestsellers';
  return {
    title: 'Best Sellers',
    description: 'Our most-loved scents, ranked by popularity.',
    alternates: { canonical },
  };
}

export default async function BestSellersPage({
  searchParams,
}: {
  searchParams: Promise<SP>;
}) {
  const sp = await searchParams;
  return (
    <CatalogPage
      searchParams={sp}
      basePath="/collections/bestsellers"
      presetOrderby="popularity"
      heroTitle="Best Sellers"
      heroCaption="Our most-loved scents, ranked by popularity."
      heroCrumbs={[
        { label: 'Home', href: '/' },
        { label: 'Catalog', href: '/catalog' },
        { label: 'Best Sellers' },
      ]}
    />
  );
}
