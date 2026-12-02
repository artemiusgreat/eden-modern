'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { MDBContainer, MDBRow, MDBCol, MDBIcon } from 'mdb-react-ui-kit';
import type { StoreProduct, StoreCategory, WpPost } from '@/lib/woo';
import { emailError } from '@/lib/validation';
import ProductCard from './ProductCard';
import HeroParallax from './HeroParallax';
import styles from './HomeView.module.css';

const PROMISES = [
  { icon: 'certificate', title: '100% Authentic', text: 'Genuine designer fragrances and beauty, sourced from trusted brands.', href: '/catalog' },
  { icon: 'truck-fast', title: 'Free Shipping', text: 'Free shipping on all orders over $50, tracked door to door.', href: '/refunds-and-returns' },
  { icon: 'lock', title: 'Personal Assistant', text: 'Personal online assistane available to you 24/7.', href: '/product-finder' },
];

const STEPS = [
  { icon: 'magnifying-glass', num: '01', title: 'Discover', text: 'Browse curated collections and find your perfect match.' },
  { icon: 'bag-shopping', num: '02', title: 'Choose', text: 'Add authentic pieces to your bag with confidence.' },
  { icon: 'credit-card', num: '03', title: 'Checkout', text: 'Fast, encrypted checkout in under a minute.' },
  { icon: 'truck-fast', num: '04', title: 'Delivery', text: 'Carefully packed and shipped straight to your door.' },
  { icon: 'star', num: '05', title: 'Enjoy', text: 'Unbox, indulge, and make it unmistakably yours.' },
];

const BRANDS = [
  // Brand product shots uploaded by Sonia (commit b2388e1); all square.
  // Prada has two shots - Brand-Prada.jpg (Paradoxe) is the card image;
  // Brand-Prada-Green.jpg is spare for now.
  { name: 'Yves Saint Laurent', image: '/images/brands/Brand-YSL.jpg', href: '/catalog?pa_brand=yves-saint-laurent', sub: 'Designer fragrance · beauty' },
  { name: 'Parfums de Marly', image: '/images/brands/Brand-Marly.jpg', href: '/catalog?pa_brand=parfums-de-marly', sub: 'French niche perfumery' },
  { name: 'Afnan', image: '/images/brands/Brand-Afnan.jpg', href: '/catalog?pa_brand=afnan', sub: 'Contemporary Arabian scents' },
  { name: 'Prada', image: '/images/brands/Brand-Prada.jpg', href: '/catalog?pa_brand=prada', sub: 'Designer fragrance · beauty' },
  { name: 'Dior', image: '/images/brands/Brand-Jadore.jpg', href: '/catalog?pa_brand=christian-dior', sub: 'Parisian fashion · fragrance' },
  { name: 'Hermès', image: '/images/brands/Brand-Hermes.jpg', href: '/catalog?pa_brand=hermes', sub: 'Luxury goods · fragrance' },
];

/* Shop-by-intent cards, right under the hero (cf. theperfumespot.com).
   Links verified against the live catalog: pa_gender men/women are real
   WooCommerce attribute terms (917 / 1,383 products), and max_price=50 is
   a supported catalog filter. Images reuse existing local assets. */
const COLLECTIONS = [
  { name: 'Best Sellers', image: '/images/ambient-perfume.jpg', href: '/catalog?orderby=popularity', sub: 'Our most-loved scents' },
  { name: 'Fragrances for men', image: '/images/categories/men-perfumes.jpg', href: '/catalog?category=perfumes-colognes&pa_gender=men', sub: 'Woody · Spicy · Fresh' },
  { name: 'Fragrances for women', image: '/images/categories/women-perfumes.jpg', href: '/catalog?category=perfumes-colognes&pa_gender=women', sub: 'Floral · Fruity · Musky' },
  { name: 'Gifts under $50', image: '/images/categories/presents.jpg', href: '/catalog?max_price=50', sub: 'Thoughtful gifts · Under $50' },
];

function NewsletterCta() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');

  async function subscribe(e: FormEvent) {
    e.preventDefault();
    setError('');
    // Standard inline validation (lib/validation.ts) - no native popovers.
    const fe = emailError(email);
    setFieldError(fe);
    if (fe) return;
    const clean = email.trim();
    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (res.ok && data?.ok) {
        setDone(true);
      } else {
        setError(data?.error ?? 'Could not subscribe. Please try again.');
      }
    } catch {
      setError('Could not subscribe. Please try again.');
    }
  }
  return (
    <section className={styles.ctaBand}>
      <MDBContainer>
        <h2>Subscribe to special offers</h2>
        <p>Join the list for exclusive offers and new arrivals.</p>
        {done ? (
          <p className={"mb-0 " + styles.inkBold}>
            <MDBIcon fas icon="circle-check" className="me-2" />
            You're on the list - welcome.
          </p>
        ) : (
          <form
            className={"newsletter-shell" + (fieldError ? " invalid" : "")}
            onSubmit={subscribe}
            noValidate
          >
            <input
              type="email"
              placeholder="Enter your email address"
              aria-label="Email address"
              aria-invalid={!!fieldError}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit">Subscribe</button>
          </form>
        )}
        {fieldError && !done && (
          <p className={"mb-0 mt-2 " + styles.errorSmall}>
            {fieldError}
          </p>
        )}
        {error && !done && (
          <p className={"mb-0 mt-2 " + styles.errorSmall}>
            {error}
          </p>
        )}
      </MDBContainer>
    </section>
  );
}

function MagazineCard({ post }: { post: WpPost }) {
  const date = new Date(post.date).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  return (
    <Link href={`/magazine/${post.slug}`} className="journal-card-dark">
      <div className="journal-media-dark">
        {post.image ? (
          <img src={post.image} alt={post.title} loading="lazy" />
        ) : (
          <div className="w-100 h-100 d-flex align-items-center justify-content-center">
            <MDBIcon fas icon="pen-nib" size="2x" className={styles.goldIcon} />
          </div>
        )}
      </div>
      <div className="p-4">
        <p className={"kicker mb-2 " + styles.kickerSm}>{date}</p>
        <h2 className={"mb-2 " + styles.h2Md}>{post.title}</h2>
        <div
          className={"prose-wp small " + styles.clamp3}
          dangerouslySetInnerHTML={{ __html: post.excerpt }}
        />
        <span className={"text-gold mt-3 d-block " + styles.readMore}>
          Read story <MDBIcon fas icon="arrow-right" className="ms-1" />
        </span>
      </div>
    </Link>
  );
}

export default function HomeView({
  onSale,
  newest,
  featured,
  topCats,
  posts,
}: {
  onSale: StoreProduct[];
  newest: StoreProduct[];
  featured: StoreProduct[];
  topCats: StoreCategory[];
  posts: WpPost[];
}) {
  const heroProduct = newest[0] ?? onSale[0];
  const featuredProducts = featured.length > 0 ? featured : newest.slice(0, 4);
  const heroImg = heroProduct?.images[0];
  const storyCat = topCats.find((c) => c.image) ?? topCats[0];
  return (
    <>
      {/* ============ HERO ============ */}
      <section className={styles.hero}>
        {heroImg && <HeroParallax src="/images/promo-banner.jpg" />}
        <div className={styles.heroShade} />
        <div className={styles.heroGlow} aria-hidden="true" />
        <MDBContainer className={`${styles.heroContent} py-5`}>
          <MDBRow>
            <MDBCol lg="8">
              <h1>
                Your signature scent
              </h1>
              <p className={`${styles.heroSub} me-3`}>
              <b className={styles.strong}>100% authentic</b> perfumes from the brands you already love. <br /><b className={styles.strong}>Discounts</b> up to 50% automatically applied. 
              </p>
              <div className={styles.heroCtas}>
                <Link href="/catalog?orderby=popularity" className={styles.heroBtn}>
                  Bestsellers <MDBIcon fas icon="arrow-right" className="ms-3" />
                </Link>
                <Link href="/product-finder" className={styles.heroLink}>
                  Find your scent <MDBIcon fas icon="arrow-right" className="ms-3" />
                </Link>
              </div>
              <p className={styles.heroTrust}>
                Free shipping over $50 &middot; 30-day returns
              </p>
            </MDBCol>
          </MDBRow>
        </MDBContainer>
      </section>

      {/* ============ COLLECTIONS ============ */}
      <section className={`noir-section ${styles.featuredCollections}`} aria-labelledby="featured-collections-heading">
        <MDBContainer>
          <div className="noir-head-split">
            <h2 id="featured-collections-heading">Collections</h2>
            <Link href="/catalog">View all <MDBIcon fas icon="arrow-right" className="ms-1" /></Link>
          </div>
          <MDBRow>
            {COLLECTIONS.map((collection) => {
              const image = collection.image;
              return (
                <MDBCol xl="3" lg="6" md="6" sm="6" className="mb-4" key={collection.name}>
                  <Link href={collection.href} className={styles.collectionCard}>
                    <div className={styles.collectionMedia}>
                      <img src={image} alt={collection.name} loading="lazy" />
                    </div>
                    <h3 className={styles.collectionCaption}>{collection.name}</h3>
                    <p>{collection.sub}</p>
                  </Link>
                </MDBCol>
              );
            })}
          </MDBRow>
        </MDBContainer>
      </section>

      {/* ============ FEATURED PRODUCTS ============ */}
      {featuredProducts.length > 0 && (
        <section className={"noir-section pb-5 " + styles.scrollMt} id="featured-products">
          <MDBContainer>
            <div className="noir-head-split">
              <h2>Trending products</h2>
              <Link href="/catalog?orderby=featured">
                View all <MDBIcon fas icon="arrow-right" className="ms-1" />
              </Link>
            </div>
            <MDBRow>
              {featuredProducts.slice(0, 4).map((p) => (
                <MDBCol xl="3" lg="6" md="6" sm="6" className="mb-4" key={p.id}>
                  <ProductCard product={p} />
                </MDBCol>
              ))}
            </MDBRow>
          </MDBContainer>
        </section>
      )}

      {/* ============ BRANDS ============ */}
      <section className={`noir-section ${styles.featuredCollections}`} aria-labelledby="brands-heading">
        <MDBContainer>
          <div className="noir-head-split">
            <h2 id="brands-heading">Brands</h2>
            <Link href="/catalog">View all <MDBIcon fas icon="arrow-right" className="ms-1" /></Link>
          </div>
          <MDBRow>
            {BRANDS.map((brand) => (
              <MDBCol xl="2" lg="4" md="6" sm="6" className="mb-4" key={brand.name}>
                <Link href={brand.href} className={styles.collectionCard}>
                  <div className={styles.collectionMedia}>
                    <img src={brand.image} alt={`${brand.name} fragrance collection`} loading="lazy" />
                  </div>
                  <h3 className={styles.collectionCaption}>{brand.name}</h3>
                  <p>{brand.sub}</p>
                </Link>
              </MDBCol>
            ))}
          </MDBRow>
        </MDBContainer>
      </section>

      {/* ============ STORY ============ */}
      {storyCat && (
        <section className={styles.pt0}>
          <MDBContainer fluid className="px-0">
            <MDBRow className="g-0">
              <MDBCol md="6">
                <div className={styles.storyMedia}>
                  {/* Category image when one is set in WooCommerce; otherwise
                      the brand collage so the half never renders empty. */}
                  <Link href="/catalog?orderby=featured" className={styles.storyMediaLink} aria-label="Shop featured products">
                    <img
                      src={'/images/story-image.jpg'}
                      alt={storyCat.name}
                      loading="lazy"
                    />
                  </Link>
                  <div className={styles.storyShade} aria-hidden="true" />
                </div>
              </MDBCol>
              <MDBCol md="6">
                <div className={styles.storyPanel}>
                  <p className={`${styles.kicker} kicker mb-3`}>Your signature scent</p>
                  <h2>
                    Beauty is personal
                    <br />
                    We make it exceptional
                  </h2>
                  <p>
                    With nearly three thousand fragrances to choose from, finding
                    the right one - especially as a gift - can feel overwhelming.
                    Just describe what you have in mind in plain words - who it is
                    for, the occasion, the kind of scent you love - and our <a className={styles.contentLink} href="/product-finder">
                      Product Finder
                    </a> will match you with the scents that fit.
                  </p>
                  <p>
                    Every match comes with a short explanation of why it suits you,
                    so you can choose with confidence instead of guessing - no
                    endless scrolling.
                  </p>
                  <div className="mt-3">
                    <Link href="/product-finder" className="btn-outline-noir">
                      Claim your signature
                    </Link>
                  </div>
                </div>
              </MDBCol>
            </MDBRow>
          </MDBContainer>
        </section>
      )}


      {/* ============ MAGAZINE ============ */}
      <section className={"noir-section " + styles.pt2}>
        <MDBContainer>
          <p className="noir-kicker">From the magazine</p>
          <h2 className="noir-title">
            <Link href="/magazine">
              Stories & rituals
            </Link>
          </h2>
          {posts.length > 0 && (
            <MDBRow>
              {posts.map((p) => (
                <MDBCol md="4" className="mb-4" key={p.id}>
                  <MagazineCard post={p} />
                </MDBCol>
              ))}
            </MDBRow>
          )}
        </MDBContainer>
      </section>

      {/* ============ CTA BAND ============ */}
      <NewsletterCta />
    </>
  );
}
