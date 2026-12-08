import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getBrandBySlug, getCatalogProducts, type StoreCategory } from '@/lib/woo';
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
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const brand = await getBrandBySlug(slug).catch(() => null);
  if (!brand) notFound();

  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1);
  const { products, totalPages } = await getCatalogProducts({
    categoryIds: [],
    attributes: [{ taxonomy: 'pa_brand', termIds: [brand.id] }],
    orderby: 'menu_order',
    page,
    perPage: PER_PAGE,
  }).catch(() => ({ products: [], total: 0, totalPages: 0 }));

  // Reuse the category listing view: a brand page is the same shape
  // (name, description, product count, product grid, pagination).
  const category: StoreCategory = {
    id: brand.id,
    name: brand.name,
    slug: brand.slug,
    description: brand.description,
    parent: 0,
    count: brand.count,
    image: null,
  };

  return (
    <CategoryView
      category={category}
      products={products}
      page={page}
      totalPages={totalPages}
      basePath={`/brands/${brand.slug}`}
    />
  );
}
