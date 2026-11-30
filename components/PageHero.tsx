import Link from 'next/link';
import { MDBBreadcrumb, MDBBreadcrumbItem, MDBContainer } from 'mdb-react-ui-kit';
import type { ReactNode } from 'react';

export interface HeroCrumb {
  label: string;
  href?: string;
}

/**
 * Unified page subheader used across the whole app: breadcrumbs only,
 * kept short — no heading, divider or caption. The page's own content
 * carries the title; the hero is just the trail back.
 * Pass `full` to restore the classic hero (title, gold divider, caption)
 * on pages that need it — Magazine and Contacts.
 */
export default function PageHero({
  crumbs,
  title,
  caption,
  full,
}: {
  crumbs: HeroCrumb[];
  title: string;
  caption?: ReactNode;
  full?: boolean;
}) {
  return (
    <div className="info-hero">
      <MDBContainer className={full ? "py-5" : "py-3"}>
        <MDBBreadcrumb className={full ? "mb-3" : "mb-0"}>
          {crumbs.map((c, i) => {
            const last = i === crumbs.length - 1;
            return c.href && !last ? (
              <MDBBreadcrumbItem key={c.label}>
                <Link href={c.href}>{c.label}</Link>
              </MDBBreadcrumbItem>
            ) : (
              <MDBBreadcrumbItem key={c.label} active>
                {c.label}
              </MDBBreadcrumbItem>
            );
          })}
        </MDBBreadcrumb>
        {full ? (
          <>
            <h1 className="font-serif page-hero-title">{title}</h1>
            <div className="divider-gold page-hero-divider" aria-hidden="true" />
            {caption ? <p className="page-hero-caption">{caption}</p> : null}
          </>
        ) : null}
      </MDBContainer>
    </div>
  );
}
