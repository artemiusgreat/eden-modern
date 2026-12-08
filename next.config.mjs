/** @type {import('next').NextConfig} */
const nextConfig = {
  // The fragrance finder's local embedding model loads native ONNX
  // binaries - keep it out of the webpack bundle, load it from
  // node_modules at runtime instead.
  serverExternalPackages: ['@huggingface/transformers'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'eden.indemos.com',
        pathname: '/wp-content/uploads/**',
      },
      // Post-migration WordPress host (WP moves to edenapi.indemos.com -
      // one subdomain level, covered by the *.indemos.com Cloudflare cert).
      {
        protocol: 'https',
        hostname: 'edenapi.indemos.com',
        pathname: '/wp-content/uploads/**',
      },
    ],
  },
  async rewrites() {
    return [
      // WordPress.com connection checks (Site Health, Google/Meta plugin
      // auth) expect xmlrpc.php on the Site Address. Proxy it to the WP
      // backend - the split-URL setup would otherwise 404 it.
      { source: '/xmlrpc.php', destination: 'https://edenapi.indemos.com/xmlrpc.php' },
    ];
  },
  async redirects() {
    return [
      // Legacy WooCommerce endpoints -> headless equivalents (301).
      { source: '/my-account/:path*', destination: '/account', permanent: true },
      { source: '/shop/:path*', destination: '/catalog', permanent: true },
      // Pretty collection / brand URLs redirect to the catalog with a
      // query string (301). The catalog page (CatalogPage) derives the
      // title, description and canonical from those query params, so
      // the filtered views keep their SEO titles and still rank - the
      // pretty URL itself is only a shortcut, not a page. Specific
      // collection names come first: /collections/sale must not match
      // the :slug rule below (there is no category called "sale").
      { source: '/collections/sale', destination: '/catalog?on_sale=1', permanent: true },
      { source: '/collections/bestsellers', destination: '/catalog?orderby=popularity', permanent: true },
      { source: '/collections/gifts-under-50', destination: '/catalog?max_price=50', permanent: true },
      { source: '/collections/:slug/:gender', destination: '/catalog?category=:slug&pa_gender=:gender', permanent: true },
      { source: '/collections/:slug', destination: '/catalog?category=:slug', permanent: true },
      { source: '/brands/:slug', destination: '/catalog?pa_brand=:slug', permanent: true },
      { source: '/product-category/:slug/:gender', destination: '/catalog?category=:slug&pa_gender=:gender', permanent: true },
      { source: '/product-category/:slug', destination: '/catalog?category=:slug', permanent: true },
      // Single-segment /product-category/<slug> URLs are handled by the
      // redirect above. Multi-segment hierarchical legacy URLs fall
      // through to app/product-category/[[...path]]/page.tsx, which
      // resolves the deepest valid slug from the path and redirects to
      // the catalog with that category.
      // Legacy WP blog taxonomy archives -> magazine (301).
      { source: '/category/:slug', destination: '/magazine/:slug', permanent: true },
      { source: '/tag/:slug', destination: '/magazine/:slug', permanent: true },
      // Product tags have no filtered view -> catalog root (301).
      { source: '/product-tag/:slug', destination: '/catalog', permanent: true },
      // The standalone bag page is retired: the bag lives in the drawer
      // and the order summary on /checkout (301).
      { source: '/cart', destination: '/checkout', permanent: true },
      // WooCommerce-style sharable checkout URLs (Meta shop links):
      // /checkout-link?products=ID:QTY,…&coupon=CODE lands on /checkout,
      // which imports the bundle itself. Query string passes through.
      { source: '/checkout-link', destination: '/checkout', permanent: true },
      // Legacy /releases -> /magazine (301).
      { source: '/releases/:path*', destination: '/magazine/:path*', permanent: true },
      // The finder was renamed to the category-neutral /product-finder (301).
      { source: '/fragrance-finder', destination: '/product-finder', permanent: true },
    ];
  },
};

export default nextConfig;
