/**
 * Typed client for the WooCommerce Store API (wc/store/v1) plus the
 * WordPress REST API (wp/v2) for blog posts and info pages.
 * Server-side only: uses WC_STORE_URL (never NEXT_PUBLIC_*).
 */
import { cache } from 'react';
import { env } from './env';

/** Woo sometimes returns HTML entities (e.g. "Health &amp; Beauty") in plain-text
 *  fields. Decode them before rendering so "&" shows as "&". */
const NAMED_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#039;': "'",
  '&#39;': "'",
  '&nbsp;': ' ',
  '&hellip;': '…',
  '&mdash;': '-',
  '&ndash;': '–',
  '&rsquo;': '’',
  '&lsquo;': '‘',
  '&rdquo;': '”',
  '&ldquo;': '“',
};

export function decodeEntities(s: string | undefined | null): string {
  if (!s) return '';
  return s.replace(/&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z0-9]+);/g, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1]?.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isNaN(n) ? m : String.fromCodePoint(n);
    }
    return NAMED_ENTITIES[m] ?? m;
  });
}

export interface StoreImage {
  id: number;
  src: string;
  thumbnail: string;
  srcset: string;
  sizes: string;
  name: string;
  alt: string;
}

export interface StorePrices {
  price: string; // minor units, e.g. "3683" = $36.83
  regular_price: string;
  sale_price: string;
  currency_code: string;
  currency_symbol: string;
  currency_minor_unit: number;
  currency_decimal_separator: string;
  currency_thousand_separator: string;
}

export interface StoreCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  parent: number;
  count: number;
  image: StoreImage | null;
  permalink?: string;
}

export interface StoreAttribute {
  id: number;
  name: string;
  taxonomy: string;
  has_variations: boolean;
  terms: { id: number; name: string; slug: string; default: boolean }[];
}

export interface StoreProduct {
  id: number;
  name: string;
  slug: string;
  permalink: string;
  type: string;
  description: string;
  short_description: string;
  sku: string;
  prices: StorePrices;
  on_sale: boolean;
  average_rating: string;
  review_count: number;
  images: StoreImage[];
  categories: { id: number; name: string; slug: string; link: string }[];
  tags: { id: number; name: string; slug: string }[];
  attributes: StoreAttribute[];
  variations: { id: number; attributes: Record<string, string> }[];
  is_purchasable: boolean;
  is_in_stock: boolean;
  stock_availability: { text: string; class: string };
  add_to_cart: { minimum: number; maximum: number; multiple_of: number };
}

export interface StoreCartItem {
  key: string;
  id: number;
  quantity: number;
  name: string;
  short_description: string;
  sku: string;
  permalink: string;
  images: { id: number; src: string; thumbnail: string; alt: string; name: string }[];
  prices: StorePrices & { line_subtotal: string; line_total: string };
  totals: { line_subtotal: string; line_total: string };
}

export interface StoreCart {
  items: StoreCartItem[];
  items_count: number;
  totals: {
    total_items: string;
    total_price: string;
    currency_minor_unit: number;
    currency_symbol: string;
  };
}

/** WordPress blog post (wp/v2). */
export interface WpPost {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  date: string;
  image: string | null;
}

/** WordPress info page (wp/v2/pages): privacy, refunds, contacts. */
export interface WpPage {
  title: string;
  content: string;
}

function apiUrl(base: string, params: Record<string, string | number | undefined> = {}) {
  // Read lazily: this module is imported (for types/helpers) by client
  // components, where server env values don't exist.
  const url = new URL(base, env.WC_STORE_URL);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  }
  return url.toString();
}

async function wooGet<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const res = await fetch(apiUrl(`/wp-json/wc/store/v1${path}`, params), {
    headers: { Accept: 'application/json' },
    next: { revalidate: 3600 }, // ISR: revalidate catalog data hourly
  });
  if (!res.ok) {
    throw new Error(`Woo Store API ${path} failed: ${res.status}`);
  }
  return (await res.json()) as T;
}

async function wpGet<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const res = await fetch(apiUrl(`/wp-json/wp/v2${path}`, params), {
    headers: { Accept: 'application/json' },
    next: { revalidate: 3600 },
  });
  if (!res.ok) {
    throw new Error(`WP API ${path} failed: ${res.status}`);
  }
  return (await res.json()) as T;
}

function decodeProduct(p: StoreProduct): StoreProduct {
  p.name = decodeEntities(p.name);
  p.categories = p.categories.map((c) => ({ ...c, name: decodeEntities(c.name) }));
  return p;
}

export interface ProductQuery {
  per_page?: number;
  page?: number;
  category?: number;
  search?: string;
  slug?: string;
  on_sale?: boolean;
  featured?: boolean;
  min_price?: number; // minor units; listings pass 1 to exclude $0 products
  orderby?: 'menu_order' | 'popularity' | 'rating' | 'date' | 'price' | 'price-desc';
}

function productParams(q: ProductQuery): Record<string, string | number | undefined> {
  // 'price-desc' is a UI-level value, not a valid Store API orderby (400s).
  const orderby = q.orderby === 'price-desc' ? 'price' : q.orderby;
  const order =
    q.orderby === 'price-desc' ? 'desc' : q.orderby === 'price' ? 'asc' : undefined;
  return {
    per_page: q.per_page ?? 12,
    page: q.page,
    category: q.category,
    search: q.search,
    slug: q.slug,
    on_sale: q.on_sale ? 'true' : undefined,
    featured: q.featured ? 'true' : undefined,
    min_price: q.min_price,
    orderby,
    order,
  };
}

export async function getProducts(q: ProductQuery = {}) {
  const products = await wooGet<StoreProduct[]>('/products', productParams(q));
  return products.map(decodeProduct);
}

/** Paged variant of getProducts: also returns the X-WP-TotalPages page count. */
export async function getProductsPaged(q: ProductQuery = {}) {
  const { data, totalPages } = await wooGetPaged<StoreProduct[]>('/products', productParams(q));
  return { products: data.map(decodeProduct), totalPages };
}

/** Fetch specific products by ID. Order is NOT preserved - callers re-sort. */
export async function getProductsByIds(ids: number[]) {
  if (!ids.length) return [];
  const products = await wooGet<StoreProduct[]>('/products', {
    include: ids.join(','),
    per_page: ids.length,
  });
  return products.map(decodeProduct);
}

export const getProductBySlug = cache(async (slug: string): Promise<StoreProduct | null> => {
  // Fast path: Store API slug query (works for catalog-visible products).
  const products = await getProducts({ slug, per_page: 1 });
  if (products[0]) return products[0];

  // Fallback: the product may be catalog-hidden - invisible to Store API
  // queries (like `?slug=`), the same way hidden products don't appear in
  // WP shop loops. But WP still serves them on direct URL access, so for URL
  // parity we resolve the ID via wp/v2 and fetch by ID: a direct ID lookup
  // bypasses the Store API's visibility filter.
  // NOTE: wp/v2 with auth returns draft products too - filter to publish only,
  // otherwise supplier-marked drafts (out of stock) leak through here.
  try {
    const wpProducts = await wpGet<{ id: number; slug: string; status: string }[]>('/product', {
      slug,
      per_page: 1,
      status: 'publish',
    } as Record<string, string | number | undefined>);
    const match = wpProducts.find((p) => p.slug === slug && p.status === 'publish');
    if (!match) return null;
    const byId = await wooGet<StoreProduct>(`/products/${match.id}`);
    return decodeProduct(byId);
  } catch {
    return null;
  }
});

export const getCategories = cache(async () => {
  const cats = await wooGet<StoreCategory[]>('/products/categories', {
    per_page: 100,
    hide_empty: 'true',
  } as Record<string, string | number | undefined>);
  return cats.map((c) => ({ ...c, name: decodeEntities(c.name) }));
});

export async function getCategoryBySlug(slug: string): Promise<StoreCategory | null> {
  // NOTE: the Store API ignores the `slug` query param (returns the full list),
  // so filter client-side instead of trusting `cats[0]`.
  const cats = await wooGet<StoreCategory[]>('/products/categories', {
    per_page: 100,
  } as Record<string, string | number | undefined>);
  const c = cats.find((cat) => cat.slug === slug);
  return c ? { ...c, name: decodeEntities(c.name) } : null;
}

/** In-memory filter: drop out-of-stock and $0-price products from listings.
 * No extra API/DB queries - runs on already-fetched data. */
export function isSellable(p: StoreProduct): boolean {
  return p.is_in_stock && Number(p.prices?.price || 0) > 0;
}

export async function getRelatedProducts(productId: number, perPage = 4) {
  const products = await wooGet<StoreProduct[]>('/products', {
    related: productId,
    per_page: perPage,
  } as Record<string, string | number | undefined>);
  return products.map(decodeProduct);
}

interface WpPostRaw {
  id: number;
  slug: string;
  date: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content?: { rendered: string };
  _embedded?: { 'wp:featuredmedia'?: { source_url: string }[] };
}

function toPost(p: WpPostRaw, withContent: boolean): WpPost {
  return {
    id: p.id,
    slug: p.slug,
    title: decodeEntities(p.title.rendered),
    excerpt: p.excerpt.rendered,
    content: withContent && p.content ? p.content.rendered : '',
    date: p.date,
    image: p._embedded?.['wp:featuredmedia']?.[0]?.source_url ?? null,
  };
}

export async function getPosts(perPage = 9): Promise<WpPost[]> {
  // NOTE: `_fields` is intentionally not used here - WordPress skips `_embed`
  // when `_fields` is present, which broke featured images.
  const posts = await wpGet<WpPostRaw[]>('/posts', {
    per_page: perPage,
    _embed: 'wp:featuredmedia',
  });
  return posts.map((p) => toPost(p, false));
}

/** Paged posts for /magazine - also returns WP's total page count. */
export async function getPostsPaged(
  perPage = 12,
  page = 1
): Promise<{ posts: WpPost[]; totalPages: number }> {
  const res = await fetch(
    apiUrl('/wp-json/wp/v2/posts', {
      per_page: perPage,
      page,
      _embed: 'wp:featuredmedia',
    }),
    {
      headers: { Accept: 'application/json' },
      next: { revalidate: 3600 },
    }
  );
  if (!res.ok) {
    throw new Error(`WP API /posts failed: ${res.status}`);
  }
  const raw = (await res.json()) as WpPostRaw[];
  return {
    posts: raw.map((p) => toPost(p, false)),
    totalPages: parseInt(res.headers.get('X-WP-TotalPages') ?? '1', 10) || 1,
  };
}

export async function getPostBySlug(slug: string): Promise<WpPost | null> {
  const posts = await wpGet<WpPostRaw[]>('/posts', {
    slug,
    _embed: 'wp:featuredmedia',
  });
  return posts[0] ? toPost(posts[0], true) : null;
}

export async function getWpPage(slug: string): Promise<WpPage | null> {
  const pages = await wpGet<{ title: { rendered: string }; content: { rendered: string } }[]>('/pages', {
    slug,
    _fields: 'title,content',
  });
  if (!pages[0]) return null;
  return { title: decodeEntities(pages[0].title.rendered), content: pages[0].content.rendered };
}

/* ---------------- Catalog (filterable product listing) ---------------- */

export interface CatalogAttributeTerm {
  id: number;
  name: string;
  slug: string;
  description: string;
  count: number;
}

export interface CatalogAttribute {
  id: number;
  name: string;
  taxonomy: string; // e.g. 'pa_brand', 'pa_gender'
  terms: CatalogAttributeTerm[];
}

export interface CatalogFilters {
  categoryIds: number[];
  search?: string; // Store API full-text search
  minPrice?: number; // minor units (cents)
  maxPrice?: number; // minor units (cents)
  rating?: number; // minimum average rating, 1-5
  attributes: { taxonomy: string; termIds: number[] }[];
  onSale?: boolean;
  inStock?: boolean;
  featured?: boolean; // Store API featured flag (the star in WP admin)
  excludeIds?: number[]; // product IDs to leave out of the result
  orderby: 'menu_order' | 'popularity' | 'rating' | 'date' | 'price';
  order?: 'asc' | 'desc'; // sort direction; only price exposes both directions in the UI
  page: number;
  perPage: number;
}

export interface CatalogResult {
  products: StoreProduct[];
  total: number;
  totalPages: number;
}

async function wooGetPaged<T>(
  path: string,
  params: Record<string, string | number | undefined> = {},
  revalidate = 300 // catalog pages revalidate every 5 minutes
): Promise<{ data: T; total: number; totalPages: number }> {
  const res = await fetch(apiUrl(`/wp-json/wc/store/v1${path}`, params), {
    headers: { Accept: 'application/json' },
    next: { revalidate },
  });
  if (!res.ok) {
    throw new Error(`Woo Store API ${path} failed: ${res.status}`);
  }
  return {
    data: (await res.json()) as T,
    total: parseInt(res.headers.get('X-WP-Total') ?? '0', 10) || 0,
    totalPages: parseInt(res.headers.get('X-WP-TotalPages') ?? '0', 10) || 0,
  };
}

export async function getCatalogProducts(f: CatalogFilters): Promise<CatalogResult> {
  const params: Record<string, string | number | undefined> = {
    per_page: f.perPage,
    page: f.page,
  };
  params.orderby = f.orderby;
  if (f.order) params.order = f.order;
  if (f.categoryIds.length) params.category = f.categoryIds.join(',');
  if (f.search) params.search = f.search;
  // Listings never show unpriced ($0) products: floor min_price at 1 minor
  // unit, merged with any user-selected minimum.
  params.min_price = f.minPrice !== undefined ? Math.max(f.minPrice, 1) : 1;
  if (f.maxPrice !== undefined) params.max_price = f.maxPrice;
  if (f.rating) params.rating = f.rating;
  if (f.onSale) params.on_sale = 'true';
  if (f.inStock) params.stock_status = 'instock';
  if (f.featured) params.featured = 'true';
  if (f.excludeIds?.length) params.exclude = f.excludeIds.join(',');
  // Attribute filters use the Store API's `attributes` array shape:
  // attributes[i][attribute]=<taxonomy> + attributes[i][term_id]=<ids,
  // comma-joined (the endpoint parses it with wp_parse_id_list). The old
  // wc/v3-style `attribute`/`attribute_term` params are silently IGNORED
  // by the Store API - that was the "filters don't filter" bug. All
  // selected attributes go server-side (attribute_relation=and), so
  // totals and pagination stay correct for multi-attribute selections.
  f.attributes.forEach((attr, i) => {
    params[`attributes[${i}][attribute]`] = attr.taxonomy;
    params[`attributes[${i}][term_id]`] = attr.termIds.join(',');
  });
  if (f.attributes.length) params.attribute_relation = 'and';
  const { data, total, totalPages } = await wooGetPaged<StoreProduct[]>('/products', params);
  const products = data.map(decodeProduct);
  return { products, total, totalPages };
}

/**
 * "Featured" sort: featured products first, then the rest in menu_order.
 * The Store API has no orderby=featured, and the old mapping (featured ->
 * menu_order) just returned products in menu order, so non-featured items
 * like Zodiac Leo/Aries showed up at the top. This merges two queries:
 * the featured products (featured=true) and the rest with the featured IDs
 * excluded. Catalog positions 1..F are the featured products; F+1..total
 * are the rest, so pagination stays correct (total = featured + rest).
 * The featured list is fetched up to 100 (the Store API's per_page cap);
 * with more featured products than that, the ones past 100 would fall back
 * into the rest section instead of their featured position.
 */
export async function getCatalogProductsFeaturedFirst(f: CatalogFilters): Promise<CatalogResult> {
  const perPage = f.perPage;
  const page = f.page;
  const featuredRes = await getCatalogProducts({
    ...f,
    featured: true,
    perPage: 100,
    page: 1,
    orderby: 'menu_order',
  });
  const featuredTotal = featuredRes.total;
  const featuredIds = featuredRes.products.map((p) => p.id);
  // Featured products on this catalog page (positions (page-1)*perPage+1 .. page*perPage).
  const featuredOnPage = featuredRes.products.slice((page - 1) * perPage, page * perPage);
  const featuredCountOnPage = Math.max(
    0,
    Math.min(page * perPage, featuredTotal) - (page - 1) * perPage
  );
  const restCountOnPage = perPage - featuredCountOnPage;
  // 0-indexed offset into the rest (non-featured) list for this page.
  const restOffset = Math.max(0, (page - 1) * perPage - featuredTotal);
  let rest: StoreProduct[] = [];
  let restTotal = 0;
  if (restCountOnPage > 0) {
    // Fetch the rest page(s) covering [restOffset, restOffset + restCountOnPage).
    const firstPage = Math.floor(restOffset / perPage) + 1;
    const first = await getCatalogProducts({
      ...f,
      excludeIds: featuredIds,
      perPage,
      page: firstPage,
      orderby: 'menu_order',
    });
    restTotal = first.total;
    const combined = [...first.products];
    if (restOffset + restCountOnPage > firstPage * perPage) {
      const second = await getCatalogProducts({
        ...f,
        excludeIds: featuredIds,
        perPage,
        page: firstPage + 1,
        orderby: 'menu_order',
      });
      combined.push(...second.products);
    }
    const startInCombined = restOffset - (firstPage - 1) * perPage;
    rest = combined.slice(startInCombined, startInCombined + restCountOnPage);
  } else {
    // This page is all featured; still need the rest total for pagination.
    const probe = await getCatalogProducts({
      ...f,
      excludeIds: featuredIds,
      perPage: 1,
      page: 1,
      orderby: 'menu_order',
    });
    restTotal = probe.total;
  }
  const total = featuredTotal + restTotal;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  return { products: [...featuredOnPage, ...rest], total, totalPages };
}

/* ---------------- Faceted filter counts ---------------- */

/**
 * The sidebar counts come from the Store API's stored term/category
 * `count`, which is WRONG in two ways:
 *   1. It counts published products regardless of price, so a brand
 *      whose products are all $0 (unpriced) shows e.g. 5 while the
 *      grid - which always floors min_price at 1 - shows 0. (14 brands
 *      were affected: Benefit, Clinique, ILIA, MAC, Urban Decay, ...).
 *   2. It is global, not scoped to the other active filters: with
 *      category=Perfumes & Colognes selected, Adagio - Black showed 1
 *      (its only product is a blow dryer, in Hair Styling Tools) while
 *      the grid correctly showed 0.
 * The fix is to count the actual grid-eligible products (published,
 * priced > $0 - the Store API returns published only, and min_price=1
 * floors the price, exactly like the grid) scoped to the other active
 * filters, i.e. standard faceted counts. The Store API has no faceted
 * count endpoint (the terms endpoint ignores a ?category= param), so
 * the counts are computed from a bulk product fetch: _fields keeps each
 * product to id + categories + attributes, and the pages are fetched in
 * parallel and cached like the rest of the catalog.
 * If the bulk fetch fails, the caller falls back to the stored counts
 * (ok=false) so the catalog still renders.
 * PERFORMANCE: the Store API is slow (~3s per request), so fetching a
 * 3,000-product base set costs ~19s cold, whatever the concurrency
 * (the API, not the batching, is the bottleneck - wc/v3 is slower).
 * The facet pages are therefore cached for an HOUR (like the rest of
 * the catalog data via wooGet), not 5 minutes, so a cold load happens
 * at most once an hour per filter combination; warm loads are ~0.1s.
 * The counts can lag product changes by up to an hour, but the grid
 * itself still revalidates every 5 minutes, so what is shown is
 * always fresh - only the guide numbers can be briefly stale.
 */

/** Lightweight product shape for facet counting (via _fields). */
interface FacetProduct {
  id: number;
  categories: { id: number }[];
  attributes: { taxonomy: string; terms: { id: number }[] }[];
}

/** Store API params for one facet base set, mirroring the grid's
 * restrictions exactly (min_price floored at 1, published-only via the
 * Store API). `includeCategory` / `includeAttributes` choose which of
 * the two filter kinds the base respects. */
function facetParams(
  f: CatalogFilters,
  opts: { includeCategory: boolean; includeAttributes: boolean }
): Record<string, string | number | undefined> {
  const params: Record<string, string | number | undefined> = {};
  if (opts.includeCategory && f.categoryIds.length) params.category = f.categoryIds.join(',');
  if (f.search) params.search = f.search;
  // Same floor as the grid: listings never show unpriced ($0) products.
  params.min_price = f.minPrice !== undefined ? Math.max(f.minPrice, 1) : 1;
  if (f.maxPrice !== undefined) params.max_price = f.maxPrice;
  if (f.rating) params.rating = f.rating;
  if (f.onSale) params.on_sale = 'true';
  if (f.inStock) params.stock_status = 'instock';
  if (opts.includeAttributes) {
    f.attributes.forEach((attr, i) => {
      params[`attributes[${i}][attribute]`] = attr.taxonomy;
      params[`attributes[${i}][term_id]`] = attr.termIds.join(',');
    });
    if (f.attributes.length) params.attribute_relation = 'and';
  }
  return params;
}

/** Fetch EVERY product matching `params` (all pages), keeping only the
 * fields facet counting needs. All pages are fetched in parallel: the
 * Store API is slow per request (2-5s), so sequential pages would make
 * a 3,000-product base set take over 30s and time the page out. The
 * pages are small (_fields) and read-only, and Next caches them for
 * 5 minutes, so the burst is bounded. */
async function getAllFacetProducts(
  params: Record<string, string | number | undefined>
): Promise<FacetProduct[]> {
  const base = { ...params, per_page: 100, _fields: 'id,attributes,categories' };
  // Facet pages revalidate hourly (see the note above): a cold bulk
  // fetch is ~19s, so it must not repeat every 5 minutes.
  const first = await wooGetPaged<FacetProduct[]>('/products', { ...base, page: 1 }, 3600);
  const all = [...first.data];
  const totalPages = first.totalPages;
  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        wooGetPaged<FacetProduct[]>('/products', { ...base, page: i + 2 }, 3600).then((r) => r.data)
      )
    );
    for (const page of rest) all.push(...page);
  }
  return all;
}

/** Does a facet product match every attribute filter in `filters`?
 * Mirrors the Store API: within one attribute, any of the term ids
 * matches (OR); across attributes, all must match (AND). A product
 * with no value for an attribute never matches that attribute. */
function matchesAttributes(
  p: FacetProduct,
  filters: { taxonomy: string; termIds: number[] }[]
): boolean {
  return filters.every((a) => {
    const entry = p.attributes.find((x) => x.taxonomy === a.taxonomy);
    return entry?.terms.some((t) => a.termIds.includes(t.id)) ?? false;
  });
}

export interface CatalogFacetCounts {
  /** Per attribute taxonomy, per term id -> products matching all active
   * filters except that attribute's own selection. */
  attributeCounts: Map<string, Map<number, number>>;
  /** Per category id -> products matching all active filters except the
   * category filter. */
  categoryCounts: Map<number, number>;
  /** False when the facet fetch failed; the caller falls back to the
   * stored term/category counts so the catalog still renders. */
  ok: boolean;
}

export async function getCatalogFacetCounts(
  f: CatalogFilters,
  attributes: CatalogAttribute[]
): Promise<CatalogFacetCounts> {
  const empty: CatalogFacetCounts = { attributeCounts: new Map(), categoryCounts: new Map(), ok: false };
  try {
    // Attribute base: every active filter EXCEPT the attribute filters.
    // Category base: every active filter EXCEPT the category filter.
    // When no category/attribute filter is active the two bases are the
    // same set, so fetch it once. The two bases are fetched in parallel:
    // the Store API is slow per request, so sequential bases would
    // double the facet time and could time the page out.
    const attrParams = facetParams(f, { includeCategory: true, includeAttributes: false });
    const catParams = facetParams(f, { includeCategory: false, includeAttributes: true });
    const sameBase = JSON.stringify(attrParams) === JSON.stringify(catParams);
    const [attrBase, catBase] = sameBase
      ? [await getAllFacetProducts(attrParams), null as FacetProduct[] | null]
      : await Promise.all([getAllFacetProducts(attrParams), getAllFacetProducts(catParams)]);
    const catBaseProducts = catBase ?? attrBase;

    // Attribute counts, faceted: for attribute T, count the attribute-base
    // products that match every OTHER attribute's active selection,
    // grouped by T's terms. (The base excludes all attribute filters,
    // so the other attributes are re-applied here in memory.)
    const attributeCounts = new Map<string, Map<number, number>>();
    for (const attr of attributes) {
      const others = f.attributes.filter((a) => a.taxonomy !== attr.taxonomy);
      const counts = new Map<number, number>();
      for (const p of attrBase) {
        if (!matchesAttributes(p, others)) continue;
        const entry = p.attributes.find((a) => a.taxonomy === attr.taxonomy);
        for (const term of entry?.terms ?? []) {
          counts.set(term.id, (counts.get(term.id) ?? 0) + 1);
        }
      }
      attributeCounts.set(attr.taxonomy, counts);
    }

    // Category counts, faceted: count the category-base products by
    // category. (The base excludes the category filter, so every
    // category's count is within the other active filters. A product in
    // several categories counts toward each, like the stored count.)
    const categoryCounts = new Map<number, number>();
    for (const p of catBaseProducts) {
      for (const c of p.categories) {
        categoryCounts.set(c.id, (categoryCounts.get(c.id) ?? 0) + 1);
      }
    }

    return { attributeCounts, categoryCounts, ok: true };
  } catch {
    return empty;
  }
}

/** All product attributes that actually have terms (e.g. Brand, Gender). */
export async function getProductAttributes(): Promise<CatalogAttribute[]> {
  const attrs = await wooGet<{ id: number; name: string; taxonomy: string }[]>('/products/attributes');
  const out: CatalogAttribute[] = [];
  for (const a of attrs) {
    // Terms paginate at 100 - pa_brand alone has ~500. Fetch every page,
    // otherwise most terms never reach the sidebar (and slug -> id
    // resolution in the catalog page silently drops those selections).
    const terms: CatalogAttributeTerm[] = [];
    for (let page = 1; ; page++) {
      const batch = await wooGet<CatalogAttributeTerm[]>(`/products/attributes/${a.id}/terms`, {
        per_page: 100,
        page,
      });
      terms.push(...batch);
      if (batch.length < 100) break;
    }
    if (!terms.length) continue;
    out.push({
      id: a.id,
      name: decodeEntities(a.name),
      taxonomy: a.taxonomy,
      terms: terms.map((t) => ({
        ...t,
        name: decodeEntities(t.name),
        description: decodeEntities(t.description ?? ''),
      })),
    });
  }
  return out;
}

/** A single brand (pa_brand term) by slug, for the /brands/[slug] landing page. */
export const getBrandBySlug = cache(async (slug: string): Promise<CatalogAttributeTerm | null> => {
  const attrs = await getProductAttributes();
  const brand = attrs.find((a) => a.taxonomy === 'pa_brand');
  return brand?.terms.find((t) => t.slug === slug) ?? null;
});
