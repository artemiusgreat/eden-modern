'use client';

import Link from 'next/link';
import { MDBIcon } from 'mdb-react-ui-kit';
import type { WpPost } from '@/lib/woo';
import styles from './MagazineCard.module.css';

/** Magazine article card - shared by home, magazine index and article page. */
export default function MagazineCard({ post }: { post: WpPost }) {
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
        <p className={"kicker mb-2 " + styles.dateKicker}>{date}</p>
        <h2 className={"font-serif mb-2 " + styles.postTitle}>{post.title}</h2>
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
