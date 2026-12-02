'use client';

import Link from 'next/link';
import Image from 'next/image';
import { MDBCard, MDBCardBody, MDBIcon } from 'mdb-react-ui-kit';
import type { StoreProduct } from '@/lib/woo';
import { isSellable } from '@/lib/woo';
import { formatPrice } from '@/lib/format';
import AddToCartButton from './AddToCartButton';
import RatingStars from './RatingStars';
import styles from './ProductCard.module.css';
import btnStyles from './AddToCartButton.module.css';

function discountPct(p: StoreProduct): number | null {
  const reg = parseInt(p.prices.regular_price || '0', 10);
  const sale = parseInt(p.prices.sale_price || '0', 10);
  if (p.on_sale && reg > 0 && sale > 0 && sale < reg) {
    return Math.round((1 - sale / reg) * 100);
  }
  return null;
}

/** Brand from the WooCommerce pa_brand attribute, e.g. "Hugo Boss". */
function brandName(p: StoreProduct): string | null {
  const attr = p.attributes.find((a) => a.taxonomy === 'pa_brand');
  return attr?.terms[0]?.name ?? null;
}

export default function ProductCard({ product, badge }: { product: StoreProduct; badge?: 'new' | 'bestseller' }) {
  const img = product.images[0];
  const { prices } = product;
  const rating = parseFloat(product.average_rating || '0');
  const pct = discountPct(product);
  const purchasable = isSellable(product);
  const brand = brandName(product);

  /** The Add/View button in two variants: the hover overlay inside the
      image (desktop) and the always-visible button in the price row at
      the card's bottom-right corner (mobile). Only one is shown at a
      time (see .mobileAdd / .hoverAdd in ProductCard.module.css). */
  const renderAdd = (overlay: boolean) => {
    const cls = overlay ? `${btnStyles.cartBtn} ${btnStyles.hoverBtn}` : btnStyles.cartBtn;
    return product.type === 'variable' ? (
      <Link href={`/products/${product.slug}`} className={cls} aria-label={`View ${product.name}`}>
        <MDBIcon fas icon="list-check" />
        <span className={styles.cartLabel}>View</span>
      </Link>
    ) : (
      <AddToCartButton
        productId={product.id}
        disabled={!purchasable}
        className={cls}
        ariaLabel={purchasable ? `Add ${product.name} to bag` : 'Out of stock'}
      >
        <MDBIcon fas icon="bag-shopping" />
        <span className={styles.cartLabel}>Add</span>
      </AddToCartButton>
    );
  };

  return (
    <MDBCard className={`h-100 ${styles.card}`}>
      <div className={styles.media}>
        <Link href={`/products/${product.slug}`} aria-label={product.name} className={styles.mediaLink}>
          {img ? (
            <Image
              src={img.src}
              alt={img.alt || product.name}
              width={800}
              height={800}
              loading="lazy"
              sizes="(max-width: 768px) 50vw, 360px"
              className={styles.mediaImg}
            />
          ) : (
            <span className={styles.noImage}>
              <MDBIcon fas icon="image" size="3x" />
            </span>
          )}
        </Link>
        <div className={styles.hoverAdd}>{renderAdd(true)}</div>
      </div>
      <MDBCardBody className={styles.cardBody}>
        <h3 className={styles.name}>
          <Link href={`/products/${product.slug}`}>{product.name}</Link>
        </h3>
        {rating > 0 && (
          <div className={styles.ratingRow}>
            <RatingStars rating={rating} />
            <span>({product.review_count} {product.review_count === 1 ? 'Review' : 'Reviews'})</span>
          </div>
        )}
        <div className={styles.priceRow}>
          <div className={styles.priceGroup}>
            {product.on_sale ? (
              <>
                <span className={styles.priceSale}>
                  {formatPrice(prices.sale_price, prices.currency_minor_unit, prices.currency_symbol)}
                </span>
                <span className={styles.priceRegular}>
                  {formatPrice(prices.regular_price, prices.currency_minor_unit, prices.currency_symbol)}
                </span>
              </>
            ) : (
              <span className={styles.priceNow}>
                {formatPrice(prices.price, prices.currency_minor_unit, prices.currency_symbol)}
              </span>
            )}
          </div>
          <div className={styles.mobileAdd}>{renderAdd(false)}</div>
        </div>
      </MDBCardBody>
    </MDBCard>
  );
}
