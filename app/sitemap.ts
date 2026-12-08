import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';
import { getProductsPaged, getPosts, getCategories, getProductAttributes } from '@/lib/woo';

// Canonical public URL of the storefront (what Google/FB/Pinterest should index).
const SITE = env.NEXT_PUBLIC_SITE_URL;

/**
 * Sitemap for the headless cutover: every URL matches the legacy
 * WordPress/WooCommerce structure 1:1 (/products/{slug},
 * /product-category/{slug}, /magazine/{slug}), so product links already
 * circulating in Facebook/Google/Pinterest keep resolving without redirects.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE}/catalog`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE}/catalog?orderby=popularity`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE}/catalog?on_sale=1`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${SITE}/catalog?max_price=50`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${SITE}/magazine`, lastModified: now, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${SITE}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE}/contacts`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE}/refunds-and-returns`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE}/shipping`, changeFrequency: 'yearly', priority: 0.3 },
  ];

  // All products (paged) - each failure mode degrades to "no entries"
  // rather than killing the whole sitemap.
  try {
    let page = 1;
    for (;;) {
      const { products, totalPages } = await getProductsPaged({ per_page: 100, page });
      for (const p of products) {
        if (p.slug) {
          entries.push({
            url: `${SITE}/products/${p.slug}`,
            changeFrequency: 'weekly',
            priority: 0.8,
            // Product photos for Google Images - already on the fetched
            // product, zero extra API calls.
            images: p.images.map((i) => i.src).filter(Boolean),
          });
        }
      }
      if (page >= (totalPages || 0) || products.length === 0) break;
      page += 1;
    }
  } catch {
    /* leave product entries out rather than 500ing the sitemap */
  }

  // Magazine posts.
  try {
    const posts = await getPosts(100);
    for (const p of posts) {
      entries.push({
        url: `${SITE}/magazine/${p.slug}`,
        lastModified: p.date ? new Date(p.date) : undefined,
        changeFrequency: 'monthly',
        priority: 0.6,
        ...(p.image ? { images: [p.image] } : {}),
      });
    }
  } catch {
    /* ignore */
  }

  // Category-filtered catalog views (/catalog?category=<slug>) - the
  // canonical collection URLs, with unique titles and self-canonicals,
  // so Google discovers them systematically instead of only when it
  // stumbles on a filtered catalog URL. The old pretty /collections/
  // URLs redirect here.
  // Gender-filtered category views
  // (/catalog?category=<slug>&pa_gender=<gender>) are listed too -
  // they are linked from the nav and the home page.
  try {
    const categories = await getCategories();
    for (const c of categories) {
      if (c.slug) {
        entries.push({
          url: `${SITE}/catalog?category=${c.slug}`,
          changeFrequency: 'weekly',
          priority: 0.7,
        });
      }
    }
    const perfumes = categories.find((c) => c.slug === 'perfumes-colognes');
    if (perfumes) {
      for (const gender of ['kids', 'men', 'women', 'unisex']) {
        entries.push({
          url: `${SITE}/catalog?category=perfumes-colognes&pa_gender=${gender}`,
          changeFrequency: 'weekly',
          priority: 0.6,
        });
      }
    }
  } catch {
    /* ignore */
  }

  // Brand-filtered catalog views (/catalog?pa_brand=<slug>). Only
  // brands with enough products to make a landing page worth indexing
  // (10+); the long tail stays as catalog filters.
  try {
    const attrs = await getProductAttributes();
    const brand = attrs.find((a) => a.taxonomy === 'pa_brand');
    for (const t of brand?.terms ?? []) {
      if (t.slug && t.count >= 10) {
        entries.push({
          url: `${SITE}/catalog?pa_brand=${t.slug}`,
          changeFrequency: 'weekly',
          priority: 0.6,
        });
      }
    }
  } catch {
    /* ignore */
  }

  return entries;
}
