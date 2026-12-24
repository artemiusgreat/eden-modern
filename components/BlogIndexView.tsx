'use client';

import styles from './BlogIndexView.module.css';
import { MDBContainer, MDBRow, MDBCol } from 'mdb-react-ui-kit';
import PageHero from './PageHero';
import CatalogPagination from './CatalogPagination';
import MagazineCard from './MagazineCard';
import type { WpPost } from '@/lib/woo';

export default function BlogIndexView({
  posts,
  page = 1,
  totalPages = 1,
}: {
  posts: WpPost[];
  page?: number;
  totalPages?: number;
}) {
  return (
    <>
      <PageHero
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Magazine' },
        ]}
        title="The Magazine"
        caption="Fragrance notes, skincare science and beauty rituals - from our editors."
        full
      />
      <MDBContainer className="py-5">
        {posts.length === 0 ? (
          <p className={styles.muted}>Stories are on their way - check back soon.</p>
        ) : (
          <MDBRow>
            {posts.map((p) => (
              <MDBCol md="4" className="mb-4" key={p.id}>
                <MagazineCard post={p} />
              </MDBCol>
            ))}
          </MDBRow>
        )}
        <CatalogPagination page={page} totalPages={totalPages} params={{}} basePath="/magazine" />
      </MDBContainer>
    </>
  );
}
