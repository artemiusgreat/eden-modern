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
  const canonical = page > 1 ? `/collections/sale?page=${page}` : '/collections/sale';
  return {
    title: 'On Sale',
    description: 'Discounted scents and skincare, while they last.',
    alternates: { canonical },
  };
}

export default async function SalePage({
  searchParams,
}: {
  searchParams: Promise<SP>;
}) {
  const sp = await searchParams;
  return (
    <CatalogPage
      searchParams={sp}
      basePath="/collections/sale"
      presetOnSale
      heroTitle="On Sale"
      heroCaption="Discounted scents and skincare, while they last."
      heroCrumbs={[
        { label: 'Home', href: '/' },
        { label: 'Catalog', href: '/catalog' },
        { label: 'On Sale' },
      ]}
    />
  );
}
