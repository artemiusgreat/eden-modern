import { getProducts, getCategories, getPosts } from '@/lib/woo';
import { organizationJsonLd } from '@/lib/seo';
import HomeView from '@/components/HomeView';

export const revalidate = 3600;

export const metadata = {
  title: 'Indemos - Designer Perfumes, Skincare & Cosmetics',
  description: 'Shop authentic designer fragrances, skincare and cosmetics. New arrivals, bestsellers and exclusive deals on top brands.',
};

export default async function HomePage() {
  const [onSale, newest, featured, categories, posts] = await Promise.all([
    getProducts({ on_sale: true, per_page: 4, min_price: 1 }).catch(() => []),
    getProducts({ orderby: 'date', per_page: 8, min_price: 1 }).catch(() => []),
    // WooCommerce has no `featured` flag set on any product (Store API
    // ?featured=true returns 0), so "featured" = most popular / best-selling.
    getProducts({ orderby: 'popularity', per_page: 4, min_price: 1 }).catch(() => []),
    getCategories().catch(() => []),
    getPosts(3).catch(() => []),
  ]);

  const topCats = categories.filter((c) => c.parent === 0).slice(0, 6);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd()) }}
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
