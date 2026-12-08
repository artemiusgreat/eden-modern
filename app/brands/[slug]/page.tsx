import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getBrandBySlug } from '@/lib/woo';
import { stripHtml } from '@/lib/format';
import CatalogPage, { type SP } from '@/components/CatalogPage';

export const revalidate = 3600;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const brand = await getBrandBySlug(slug).catch(() => null);
  if (!brand) return { title: 'Brand not found' };
  // Canonical: page 1 is the bare brand URL, page 2+ self-canonicalizes
  // (same rule as the catalog and category pages).
  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1);
  const canonical = page > 1 ? `/brands/${slug}?page=${page}` : `/brands/${slug}`;
  return {
    title: brand.name,
    description: stripHtml(brand.description).slice(0, 160) || `${brand.name} - Indemos`,
    alternates: { canonical },
  };
}

export default async function BrandPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SP>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const brand = await getBrandBySlug(slug).catch(() => null);
  if (!brand) notFound();

  const caption =
    stripHtml(brand.description || '').slice(0, 160) ||
    `Browse ${brand.name} - filter by what matters to you.`;

  return (
    <CatalogPage
      searchParams={sp}
      basePath={`/brands/${slug}`}
      presetBrandSlug={brand.slug}
      presetChips={[{ label: brand.name, href: '/catalog' }]}
      heroTitle={brand.name}
      heroCaption={caption}
      heroCrumbs={[
        { label: 'Home', href: '/' },
        { label: 'Catalog', href: '/catalog' },
        { label: brand.name },
      ]}
    />
  );
}
