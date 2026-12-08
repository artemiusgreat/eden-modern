import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCategoryBySlug, getProductAttributes, type CatalogAttributeTerm } from '@/lib/woo';
import { stripHtml } from '@/lib/format';
import CatalogPage, { type SP } from '@/components/CatalogPage';

export const revalidate = 3600;

/** Resolve a gender slug (e.g. 'men') to its pa_gender term. */
async function resolveGender(slug: string): Promise<CatalogAttributeTerm | null> {
  const attributes = await getProductAttributes().catch(() => []);
  const genderAttr = attributes.find((a) => a.taxonomy === 'pa_gender');
  return genderAttr?.terms.find((t) => t.slug.toLowerCase() === slug.toLowerCase()) ?? null;
}

/** Display name for a category + gender page. */
function displayTitle(categoryName: string, genderName: string): string {
  // "Perfumes & Colognes for Men", "Unisex Perfumes & Colognes".
  return genderName.toLowerCase() === 'unisex'
    ? `Unisex ${categoryName}`
    : `${categoryName} for ${genderName}`;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; gender: string }>;
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { slug, gender } = await params;
  const { page: pageParam } = await searchParams;
  const [category, genderTerm] = await Promise.all([
    getCategoryBySlug(slug).catch(() => null),
    resolveGender(gender).catch(() => null),
  ]);
  if (!category || !genderTerm) return { title: 'Category not found' };
  const title = displayTitle(category.name, genderTerm.name);
  // This route stays for compatibility, but the canonical collection URL
  // is /collections/<slug>/<gender>. Page 1 is the bare nested URL,
  // page 2+ self-canonicalizes (same rule as the catalog page).
  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1);
  const base = `/collections/${slug}/${genderTerm.slug}`;
  const canonical = page > 1 ? `${base}?page=${page}` : base;
  return {
    title,
    description: stripHtml(category.description).slice(0, 160) || `${title} - Indemos`,
    alternates: { canonical },
  };
}

export default async function CategoryGenderPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; gender: string }>;
  searchParams: Promise<SP>;
}) {
  const { slug, gender } = await params;
  const sp = await searchParams;
  const [category, genderTerm] = await Promise.all([
    getCategoryBySlug(slug).catch(() => null),
    resolveGender(gender).catch(() => null),
  ]);
  if (!category || !genderTerm) notFound();

  const title = displayTitle(category.name, genderTerm.name);
  const caption =
    stripHtml(category.description || '').slice(0, 160) ||
    `Browse ${title} - filter by what matters to you.`;

  return (
    <CatalogPage
      searchParams={sp}
      basePath={`/product-category/${slug}/${genderTerm.slug}`}
      presetCategoryIds={[category.id]}
      presetGenderSlug={genderTerm.slug}
      presetChips={[
        // Removing the category keeps the gender (it has no route of
        // its own, so it stays as a query on the plain catalog);
        // removing the gender leaves the canonical category route.
        { label: category.name, href: `/catalog?pa_gender=${genderTerm.slug}` },
        { label: genderTerm.name, href: `/collections/${slug}` },
      ]}
      heroTitle={title}
      heroCaption={caption}
      heroCrumbs={[
        { label: 'Home', href: '/' },
        { label: 'Catalog', href: '/catalog' },
        { label: category.name, href: `/product-category/${slug}` },
        { label: genderTerm.name },
      ]}
    />
  );
}
