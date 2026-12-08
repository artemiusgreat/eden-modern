import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCategoryBySlug } from '@/lib/woo';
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
  const category = await getCategoryBySlug(slug).catch(() => null);
  if (!category) return { title: 'Category not found' };
  // This route stays for compatibility, but the canonical collection URL
  // is /collections/<slug>. Page 1 is the bare collection URL, page 2+
  // self-canonicalizes (same rule as the catalog page).
  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1);
  const canonical = page > 1 ? `/collections/${slug}?page=${page}` : `/collections/${slug}`;
  return {
    title: category.name,
    description: stripHtml(category.description).slice(0, 160) || `${category.name} - Indemos`,
    alternates: { canonical },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SP>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const category = await getCategoryBySlug(slug).catch(() => null);
  if (!category) notFound();

  const caption =
    stripHtml(category.description || '').slice(0, 160) ||
    `Browse ${category.name} - filter by what matters to you.`;

  return (
    <CatalogPage
      searchParams={sp}
      basePath={`/product-category/${slug}`}
      presetCategoryIds={[category.id]}
      presetChips={[{ label: category.name, href: '/catalog' }]}
      heroTitle={category.name}
      heroCaption={caption}
      heroCrumbs={[
        { label: 'Home', href: '/' },
        { label: 'Catalog', href: '/catalog' },
        { label: category.name },
      ]}
    />
  );
}
