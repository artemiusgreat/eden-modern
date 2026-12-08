import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCategoryBySlug } from '@/lib/woo';
import { stripHtml } from '@/lib/format';
import CatalogPage, { type SP } from '@/components/CatalogPage';

export const revalidate = 3600;

/** Special collections that are not categories: a filtered view of the
 * catalog, identified by slug. The config is data, not a chain of IFs -
 * adding a new special collection is one row here, not a new folder.
 * (These used to be separate folders - /collections/sale,
 * /collections/bestsellers, /collections/gifts-under-50 - each with
 * its own page.tsx that did the same thing with a different preset.
 * This single [slug] route handles them all, and every real category
 * too, by resolving the slug to a preset below.) */
const SPECIAL_COLLECTIONS: Record<
  string,
  {
    title: string;
    caption: string;
    description: string;
    onSale?: boolean;
    orderby?: string;
    maxPrice?: number;
  }
> = {
  sale: {
    title: 'Sale',
    caption: 'Discounted pieces - filter by what matters to you.',
    description: 'Shop the sale - discounted perfumes, skincare and more at Indemos.',
    onSale: true,
  },
  bestsellers: {
    title: 'Best Sellers',
    caption: 'Our most-loved scents - filter by what matters to you.',
    description: 'Our best-selling perfumes and beauty products at Indemos.',
    orderby: 'popularity',
  },
  'gifts-under-50': {
    title: 'Gifts Under $50',
    caption: 'Thoughtful gifts under $50 - filter by what matters to you.',
    description: 'Gifts under $50 - perfumes, skincare and more at Indemos.',
    maxPrice: 50,
  },
};

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  // Canonical: page 1 is the bare collection URL, page 2+ self-canonicalizes
  // (same rule as the catalog page).
  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1);
  const canonical = page > 1 ? `/collections/${slug}?page=${page}` : `/collections/${slug}`;

  const special = SPECIAL_COLLECTIONS[slug];
  if (special) {
    return {
      title: special.title,
      description: special.description,
      alternates: { canonical },
    };
  }

  const category = await getCategoryBySlug(slug).catch(() => null);
  if (!category) return { title: 'Category not found' };
  return {
    title: category.name,
    description: stripHtml(category.description).slice(0, 160) || `${category.name} - Indemos`,
    alternates: { canonical },
  };
}

export default async function CollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SP>;
}) {
  const { slug } = await params;
  const sp = await searchParams;

  // A special collection is a filtered view, not a category: the
  // preset comes from the config table. It gets no chip - the sale /
  // bestsellers / gifts view is the page itself, not a filter.
  const special = SPECIAL_COLLECTIONS[slug];
  if (special) {
    return (
      <CatalogPage
        searchParams={sp}
        basePath={`/collections/${slug}`}
        presetOrderby={special.orderby}
        presetMaxPrice={special.maxPrice}
        presetOnSale={special.onSale}
        heroTitle={special.title}
        heroCaption={special.caption}
        heroCrumbs={[
          { label: 'Home', href: '/' },
          { label: 'Catalog', href: '/catalog' },
          { label: special.title },
        ]}
      />
    );
  }

  const category = await getCategoryBySlug(slug).catch(() => null);
  if (!category) notFound();

  const caption =
    stripHtml(category.description || '').slice(0, 160) ||
    `Browse ${category.name} - filter by what matters to you.`;

  return (
    <CatalogPage
      searchParams={sp}
      basePath={`/collections/${slug}`}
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
