import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCategoryBySlug, getProductsPaged } from '@/lib/woo';
import { stripHtml } from '@/lib/format';
import CategoryView from '@/components/CategoryView';

export const revalidate = 3600;

const PER_PAGE = 12;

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
  // Canonical: page 1 is the bare category URL, page 2+ self-canonicalizes
  // (same rule as the catalog page).
  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1);
  const canonical = page > 1 ? `/product-category/${slug}?page=${page}` : `/product-category/${slug}`;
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
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const category = await getCategoryBySlug(slug).catch(() => null);
  if (!category) notFound();

  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1);
  const { products, totalPages } = await getProductsPaged({ category: category.id, per_page: PER_PAGE, page }).catch(
    () => ({ products: [], totalPages: 0 })
  );

  return <CategoryView category={category} products={products} page={page} totalPages={totalPages} />;
}
