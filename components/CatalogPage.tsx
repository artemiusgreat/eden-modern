import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import {
  getCatalogProducts,
  getCatalogProductsFeaturedFirst,
  getCatalogFacetCounts,
  getCategories,
  getProductAttributes,
  type CatalogFilters as CatalogQuery,
  type StoreCategory,
} from '@/lib/woo';
import CatalogView, { type ActiveChip } from '@/components/CatalogView';

/**
 * Shared catalog renderer (the higher-order component that wraps the
 * catalog). Each route that shows the catalog renders this component
 * and defines its own metadata in its own generateMetadata - the
 * catalog itself carries no per-category / per-brand titles, so the
 * pretty brand/category routes get correct titles without hardcoding
 * them into the catalog page.
 *
 * - `basePath` is the URL the catalog lives at: '/catalog' for the
 *   plain catalog, '/collections/<slug>' and '/brands/<slug>' for the
 *   pretty routes. All filter / sort / pagination links are built on
 *   it, so interacting with the catalog stays on the route.
 * - `presetCategoryIds` / `presetBrandSlug` pin the route's filter:
 *   the category or brand the URL itself stands for. It is merged
 *   into the effective filters, shown selected in the sidebar, and
 *   excluded from the removable chips (it is the page, not a filter
 *   the user applied - the hero names it instead).
 * - `heroTitle` / `heroCaption` / `heroCrumbs` are the page's own
 *   heading, also defined per route.
 */

export interface HeroCrumb {
  label: string;
  href?: string;
}

interface CatalogPageProps {
  searchParams: SP;
  basePath: string;
  presetCategoryIds?: number[];
  presetBrandSlug?: string;
  /** Gender term slug pinned by the route (pa_gender), e.g. 'men' for
      /product-category/perfumes-colognes/men. Merged into the filters
      and excluded from the removable chips, like the brand preset. */
  presetGenderSlug?: string;
  /** Default sort for the route (e.g. 'popularity' for /bestsellers).
      The URL's ?orderby= wins when present, so the user can re-sort. */
  presetOrderby?: string;
  /** Price cap pinned by the route (e.g. 50 for /gifts-under-50).
      Merged into the filters and excluded from the removable chips. */
  presetMaxPrice?: number;
  /** Sale flag pinned by the route (e.g. true for /sale). Merged
      into the filters and excluded from the removable chips. */
  presetOnSale?: boolean;
  heroTitle: string;
  heroCaption: string;
  heroCrumbs: HeroCrumb[];
}

type OrderbyKey = (typeof ORDERBYS)[number];
const ORDERBYS = ['featured', 'popularity', 'rating', 'date', 'price'] as const;
const ORDERS = ['asc', 'desc'] as const;
type OrderDir = (typeof ORDERS)[number];

/** Sort dropdown options: each maps to an ?orderby= + optional ?order= pair. */
export interface SortOption {
  key: string;
  label: string;
  orderby: OrderbyKey;
  order?: OrderDir;
}

const SORT_OPTIONS: SortOption[] = [
  { key: 'featured', label: 'Featured', orderby: 'featured' },
  { key: 'popularity', label: 'Popularity', orderby: 'popularity' },
  { key: 'rating', label: 'Average rating', orderby: 'rating' },
  { key: 'date', label: 'Newest', orderby: 'date' },
  { key: 'price-asc', label: 'Price: low to high', orderby: 'price', order: 'asc' },
  { key: 'price-desc', label: 'Price: high to low', orderby: 'price', order: 'desc' },
];

const ORDERBY_API: Record<OrderbyKey, CatalogQuery['orderby']> = {
  featured: 'menu_order',
  popularity: 'popularity',
  rating: 'rating',
  date: 'date',
  price: 'price',
};

const PER_PAGE_OPTIONS = [12, 24, 36];

export type SP = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined): string | undefined =>
  Array.isArray(v) ? v[0] : v;

/** Flatten Next's searchParams for URL building + client components. */
export function flatParams(sp: SP): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) {
    const f = first(v);
    if (f !== undefined && f !== '') out[k] = f;
  }
  return out;
}

function pageUrl(basePath: string, flat: Record<string, string>): string {
  const s = new URLSearchParams(flat).toString();
  return s ? `${basePath}?${s}` : basePath;
}

/** URL with one filter removed (value(s) from a comma list, or whole key).
 *  Matching is case-insensitive and accepts several spellings of the same
 *  value - the category param legitimately arrives as IDs (?category=93)
 *  or slugs (?category=skin-care-cosmetics) depending on the inbound link,
 *  and a chip must strip its category in either form. Stripping only the
 *  ID from a slug-valued param used to produce the same URL, so the chip
 *  click showed the loading bar and changed nothing. */
function withoutFilter(
  basePath: string,
  flat: Record<string, string>,
  key: string,
  value?: string | string[]
): string {
  const p = new URLSearchParams(flat);
  if (value === undefined) {
    p.delete(key);
  } else {
    const strip = (Array.isArray(value) ? value : [value]).map((v) => v.toLowerCase());
    const vals = (p.get(key) ?? '').split(',').filter((v) => !strip.includes(v.toLowerCase()));
    if (vals.length) p.set(key, vals.join(','));
    else p.delete(key);
  }
  p.delete('page');
  return pageUrl(basePath, Object.fromEntries(p.entries()));
}

export default async function CatalogPage({
  searchParams,
  basePath,
  presetCategoryIds = [],
  presetBrandSlug,
  presetGenderSlug,
  presetOrderby,
  presetMaxPrice,
  presetOnSale,
  heroTitle,
  heroCaption,
  heroCrumbs,
}: CatalogPageProps) {
  const sp = searchParams;

  // ---- Merge the route's preset into the effective params ----
  // The preset is the filter the URL path itself stands for, so it is
  // folded into the same params the catalog logic parses. That keeps
  // the sidebar selection, chips and client URL building consistent.
  const effectiveSp: SP = { ...sp };
  if (presetCategoryIds.length) {
    const existing = (first(sp.category) ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const merged = [...new Set([...presetCategoryIds.map(String), ...existing])];
    effectiveSp.category = merged.join(',');
  }
  const presetBrandLower = presetBrandSlug?.toLowerCase();
  if (presetBrandLower) {
    const existing = (first(sp.pa_brand) ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const merged = [...new Set([presetBrandLower, ...existing])];
    effectiveSp.pa_brand = merged.join(',');
  }
  const presetGenderLower = presetGenderSlug?.toLowerCase();
  if (presetGenderLower) {
    const existing = (first(sp.pa_gender) ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const merged = [...new Set([presetGenderLower, ...existing])];
    effectiveSp.pa_gender = merged.join(',');
  }
  // Sort is a presentation choice, not a filter: the preset is only
  // the default, and the URL's ?orderby= wins when the user re-sorts.
  if (presetOrderby && !first(sp.orderby)) {
    effectiveSp.orderby = presetOrderby;
  }
  // Price cap / sale flag are the page itself, so they are pinned.
  if (presetMaxPrice !== undefined) {
    effectiveSp.max_price = String(presetMaxPrice);
  }
  if (presetOnSale) {
    effectiveSp.on_sale = '1';
  }

  const flat = flatParams(effectiveSp);
  const [categories, attributes] = await Promise.all([getCategories(), getProductAttributes()]);
  const catById = new Map<number, StoreCategory>(categories.map((c) => [c.id, c]));
  const catBySlug = new Map<string, StoreCategory>(
    categories.map((c) => [c.slug.toLowerCase(), c])
  );

  // ---- Parse URL filters ----
  // ?category= accepts numeric IDs and slugs (e.g. ?category=perfumes-colognes).
  const categoryIds: number[] = [];
  for (const raw of (first(effectiveSp.category) ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const asNum = parseInt(raw, 10);
    if (asNum > 0 && catById.has(asNum)) {
      categoryIds.push(asNum);
    } else {
      const cat = catBySlug.get(raw.toLowerCase());
      if (cat) categoryIds.push(cat.id);
    }
  }
  const minDollars = parseFloat(first(effectiveSp.min_price) ?? '');
  const maxDollars = parseFloat(first(effectiveSp.max_price) ?? '');
  const ratingRaw = parseInt(first(effectiveSp.rating) ?? '', 10);
  // ?orderby= + ?order= are separate params. ?order= is only honored for
  // price (the only sort with two directions); legacy ?orderby=price-desc
  // URLs (bookmarks, indexed) map to orderby=price&order=desc.
  const rawOrderby = first(effectiveSp.orderby) ?? '';
  const legacyDesc = rawOrderby === 'price-desc';
  const orderbyKey: OrderbyKey = legacyDesc
    ? 'price'
    : (ORDERBYS as readonly string[]).includes(rawOrderby)
      ? (rawOrderby as OrderbyKey)
      : 'featured';
  const rawOrder = first(effectiveSp.order) ?? '';
  const orderDir: OrderDir | undefined =
    orderbyKey !== 'price'
      ? undefined
      : (ORDERS as readonly string[]).includes(rawOrder)
        ? (rawOrder as OrderDir)
        : legacyDesc
          ? 'desc'
          : 'asc';
  const sortKey =
    SORT_OPTIONS.find((o) => o.orderby === orderbyKey && (o.order ?? undefined) === orderDir)
      ?.key ?? 'featured';
  const perPageRaw = parseInt(first(effectiveSp.per_page) ?? '', 10);
  const perPage = PER_PAGE_OPTIONS.includes(perPageRaw) ? perPageRaw : 12;
  const page = Math.max(1, parseInt(first(effectiveSp.page) ?? '', 10) || 1);
  const search = (first(effectiveSp.search) ?? '').trim();

  // Attribute filters: ?pa_brand=slug1,slug2 - resolved slug -> term id.
  const attrFilters: { taxonomy: string; name: string; termIds: number[]; terms: { slug: string; name: string }[] }[] = [];
  for (const attr of attributes) {
    const slugs = (first(effectiveSp[attr.taxonomy]) ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (!slugs.length) continue;
    const terms = attr.terms.filter((t) => slugs.includes(t.slug.toLowerCase()));
    if (terms.length) {
      attrFilters.push({
        taxonomy: attr.taxonomy,
        name: attr.name,
        termIds: terms.map((t) => t.id),
        terms: terms.map((t) => ({ slug: t.slug, name: t.name })),
      });
    }
  }

  const minPrice = Number.isFinite(minDollars) && minDollars >= 0 ? minDollars : null;
  const maxPrice = Number.isFinite(maxDollars) && maxDollars >= 0 ? maxDollars : null;
  const rating = ratingRaw >= 1 && ratingRaw <= 5 ? ratingRaw : null;

  const filters: CatalogQuery = {
    categoryIds,
    search: search || undefined,
    minPrice: minPrice !== null ? Math.round(minPrice * 100) : undefined,
    maxPrice: maxPrice !== null ? Math.round(maxPrice * 100) : undefined,
    rating: rating ?? undefined,
    attributes: attrFilters,
    onSale: first(effectiveSp.on_sale) === '1',
    inStock: first(effectiveSp.in_stock) === '1',
    orderby: ORDERBY_API[orderbyKey],
    order: orderDir,
    page,
    perPage,
  };

  // "Featured" is a real sort now (featured products first, then the rest),
  // not the old menu_order mapping that showed non-featured items on top.
  // The faceted filter counts are fetched alongside the grid page: they
  // count the actual grid-eligible products (published, priced > $0)
  // scoped to the other active filters, so a count never promises
  // products the grid cannot show. If the facet fetch fails, the stored
  // term/category counts are used instead (see below).
  const [{ products, total, totalPages }, facets] = await Promise.all([
    orderbyKey === 'featured'
      ? getCatalogProductsFeaturedFirst(filters)
      : getCatalogProducts(filters),
    getCatalogFacetCounts(filters, attributes),
  ]);
  if (page > totalPages && totalPages > 0) {
    const p = new URLSearchParams(flat);
    p.set('page', String(totalPages));
    redirect(pageUrl(basePath, Object.fromEntries(p.entries())));
  }

  // ---- Active filter chips ----
  // The preset is the page itself, so it gets no removable chip - the
  // hero names it. Every other applied filter gets one, as before.
  const presetCatIds = new Set(presetCategoryIds);
  const chips: ActiveChip[] = [];
  if (search) {
    chips.push({ label: `Search: “${search}”`, href: withoutFilter(basePath, flat, 'search') });
  }
  for (const id of categoryIds) {
    if (presetCatIds.has(id)) continue;
    const c = catById.get(id);
    if (c) chips.push({ label: c.name, href: withoutFilter(basePath, flat, 'category', [String(id), c.slug]) });
  }
  if (minPrice !== null || maxPrice !== null) {
    // The price-cap preset is the page itself, so it gets no chip
    // unless the user also set a minimum price.
    const isPresetCapOnly =
      presetMaxPrice !== undefined && minPrice === null && maxPrice === presetMaxPrice;
    if (!isPresetCapOnly) {
      const lo = minPrice !== null ? `$${minPrice.toFixed(0)}` : '$0';
      const hi = maxPrice !== null ? `$${maxPrice.toFixed(0)}` : 'any';
      const p = new URLSearchParams(flat);
      p.delete('min_price');
      p.delete('max_price');
      p.delete('page');
      chips.push({ label: `Price: ${lo} – ${hi}`, href: pageUrl(basePath, Object.fromEntries(p.entries())) });
    }
  }
  if (rating) {
    chips.push({
      label: rating === 5 ? 'Rated 5 stars' : `Rated ${rating}★ & up`,
      href: withoutFilter(basePath, flat, 'rating'),
    });
  }
  for (const a of attrFilters) {
    for (const t of a.terms) {
      if (a.taxonomy === 'pa_brand' && presetBrandLower && t.slug.toLowerCase() === presetBrandLower) continue;
      if (a.taxonomy === 'pa_gender' && presetGenderLower && t.slug.toLowerCase() === presetGenderLower) continue;
      chips.push({ label: t.name, href: withoutFilter(basePath, flat, a.taxonomy, t.slug) });
    }
  }
  // The sale preset is the page itself, so it gets no removable chip.
  if (filters.onSale && !presetOnSale) chips.push({ label: 'On sale', href: withoutFilter(basePath, flat, 'on_sale') });
  if (filters.inStock) chips.push({ label: 'In stock', href: withoutFilter(basePath, flat, 'in_stock') });

  // ---- Faceted counts for the sidebar ----
  // The stored term/category `count` is global and counts $0-price
  // products, so it can promise products the grid cannot show. When the
  // facet fetch succeeded, replace it with the faceted count (0 when the
  // term/category has no matching product in the current context). The
  // override is applied to copies only: the shared attributes/categories
  // (also used by the sitemap's >= 10 brand rule) keep their stored
  // counts. When the facet fetch failed, the stored counts stand.
  const facetAttributes = facets.ok
    ? attributes.map((attr) => ({
        ...attr,
        terms: attr.terms.map((t) => ({
          ...t,
          count: facets.attributeCounts.get(attr.taxonomy)?.get(t.id) ?? 0,
        })),
      }))
    : attributes;
  const facetCategories = facets.ok
    ? categories.map((c) => ({ ...c, count: facets.categoryCounts.get(c.id) ?? 0 }))
    : categories;

  const topCats = facetCategories.filter((c) => c.parent === 0);
  const from = total === 0 ? 0 : (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, total);

  return (
    <Suspense fallback={null}>
      <CatalogView
        products={products}
        total={total}
        totalPages={totalPages}
        page={page}
        perPage={perPage}
        perPageOptions={PER_PAGE_OPTIONS}
        sortKey={sortKey}
        sortOptions={SORT_OPTIONS}
        from={from}
        to={to}
        params={flat}
        categories={facetCategories}
        topCats={topCats}
        attributes={facetAttributes}
        chips={chips}
        search={search || null}
        selectedCategoryIds={categoryIds}
        minPrice={minPrice}
        maxPrice={maxPrice}
        rating={rating}
        onSale={!!filters.onSale}
        inStock={!!filters.inStock}
        basePath={basePath}
        heroTitle={heroTitle}
        heroCaption={heroCaption}
        heroCrumbs={heroCrumbs}
      />
    </Suspense>
  );
}
