import type { Metadata } from 'next';
import { getCategories, getProductAttributes } from '@/lib/woo';
import { stripHtml } from '@/lib/format';
import CatalogPage, { flatParams, type SP } from '@/components/CatalogPage';

const first = (v: string | string[] | undefined): string | undefined =>
  Array.isArray(v) ? v[0] : v;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SP>;
}): Promise<Metadata> {
  // getCategories() / getProductAttributes() are React-cached: this shares
  // the page's own fetch, so resolving names costs zero extra API calls.
  // The title / description come from the query params, so a filtered
  // view (a category, a brand, a search, the sale) keeps its own SEO
  // title and ranks for it - the pretty URL is only a redirect to
  // this page, not a page of its own. The canonical is this page
  // itself: the pretty URL redirects here, so it cannot be the
  // canonical (a canonical that redirects is contradictory).
  const sp = await searchParams;
  const [categories, attributes] = await Promise.all([
    getCategories().catch(() => []),
    getProductAttributes().catch(() => []),
  ]);
  const catParam = (first(sp.category) ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const brandParam = (first(sp.pa_brand) ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  let title = 'Catalog';
  let description = 'Browse the full catalog - filter by category, price, rating and more.';

  if (catParam.length === 1) {
    const raw = catParam[0];
    const asNum = parseInt(raw, 10);
    const cat =
      (asNum > 0 && categories.find((c) => c.id === asNum)) ||
      categories.find((c) => c.slug.toLowerCase() === raw.toLowerCase());
    if (cat) {
      title = `${cat.name} | Catalog`;
      const catDesc = stripHtml(cat.description || '').slice(0, 160);
      if (catDesc) description = catDesc;
    }
  } else if (brandParam.length === 1) {
    const brandAttr = attributes.find((a) => a.taxonomy === 'pa_brand');
    const term = brandAttr?.terms.find((t) => t.slug.toLowerCase() === brandParam[0]);
    if (term) {
      title = `${term.name} | Catalog`;
      const brandDesc = stripHtml(term.description || '').slice(0, 160);
      if (brandDesc) description = brandDesc;
    }
  } else if (first(sp.search)) {
    title = `Search: ${first(sp.search)} | Catalog`;
  } else if (first(sp.on_sale) === '1') {
    title = 'Sale | Catalog';
  }

  // Canonical: keep filters, drop page=1 (page 2+ self-canonicalizes).
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(flatParams(sp))) {
    if (k === 'page' && v === '1') continue;
    params.set(k, v);
  }
  const qs = params.toString();
  const canonical = qs ? `/catalog?${qs}` : '/catalog';

  return {
    title,
    description,
    alternates: { canonical },
  };
}

export default async function CatalogPageRoute({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  return <CatalogPage searchParams={sp} />;
}
