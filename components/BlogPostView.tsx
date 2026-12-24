'use client';

import Link from 'next/link';
import { MDBContainer, MDBRow, MDBCol, MDBIcon } from 'mdb-react-ui-kit';
import PageHero from './PageHero';
import MagazineCard from './MagazineCard';
import type { WpPost } from '@/lib/woo';
import styles from './BlogPostView.module.css';

export default function BlogPostView({ post, related }: { post: WpPost; related: WpPost[] }) {
  const date = new Date(post.date).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <>
      <PageHero
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Magazine', href: '/magazine' },
          { label: post.title },
        ]}
        title={post.title}
      />
      <MDBContainer className="py-5">
      <p className="kicker mb-2">{date}</p>
      <h1 className={"font-serif mb-4 " + styles.title}>{post.title}</h1>

      {post.image && (
        <div className={`${styles.heroImg} mb-4`}>
          <img src={post.image} alt={post.title} className={styles.heroImage} />
        </div>
      )}

      <div className="prose-wp" dangerouslySetInnerHTML={{ __html: post.content }} />

      <div className={"mt-5 pt-4 " + styles.dividerTop}>
        <Link href="/magazine" className={"text-decoration-none text-gold " + styles.backLink}>
          <MDBIcon fas icon="arrow-left" className="me-2" />
          All stories
        </Link>
      </div>

      {related.length > 0 && (
        <section className="mt-5">
          <div className="text-center mb-4">
            <p className="kicker mb-2">Keep reading</p>
            <h2 className={"font-serif " + styles.sectionTitle}>More Stories</h2>
            <div className="divider-gold" />
          </div>
          <MDBRow>
            {related.map((p) => (
              <MDBCol md="4" className="mb-4" key={p.id}>
                <MagazineCard post={p} />
              </MDBCol>
            ))}
          </MDBRow>
        </section>
      )}
    </MDBContainer>
    </>
  );
}
