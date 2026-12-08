import { getProducts, getCategories, getPosts } from '@/lib/woo';
import { organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import HomeView from '@/components/HomeView';

export const revalidate = 3600;

export const metadata = {
  title: 'Indemos - Designer Perfumes, Skincare & Cosmetics',
  description: 'Shop authentic designer fragrances, skincare and cosmetics. New arrivals, bestsellers and exclusive deals on top brands.',
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  const [onSale, newest, featuredRaw, popular, categories, posts] = await Promise.all([
    getProducts({ on_sale: true, per_page: 4, min_price: 1 }).catch(() => []),
    getProducts({ orderby: 'date', per_page: 8, min_price: 1 }).catch(() => []),
    // Real featured flag (the Store API has featured products now, so the
    // old "featured = most popular" stand-in is gone): featured first.
    // menu_order matches the catalog's Featured sort order (round 69);
    // without it the API returns the featured set in a different order.
    getProducts({ featured: true, orderby: 'menu_order', per_page: 4, min_price: 1 }).catch(() => []),
    getProducts({ orderby: 'popularity', per_page: 8, min_price: 1 }).catch(() => []),
    getCategories().catch(() => []),
    getPosts(3).catch(() => []),
  ]);

  // "Trending products" shows featured products first; if fewer than 4
  // are marked featured, the remaining slots are filled with the most
  // popular products (excluding the featured ones already shown).
  const featuredIds = new Set(featuredRaw.map((p) => p.id));
  const featured = [
    ...featuredRaw,
    ...popular.filter((p) => !featuredIds.has(p.id)),
  ].slice(0, 4);

  const topCats = categories.filter((c) => c.parent === 0).slice(0, 6);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd()) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd()) }}
      />
      <HomeView
      onSale={onSale}
      newest={newest}
      featured={featured}
      topCats={topCats}
      posts={posts}
    />
    </>
  );
}
