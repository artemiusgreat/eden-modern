import Link from 'next/link';
import { MDBBreadcrumb, MDBBreadcrumbItem, MDBContainer } from 'mdb-react-ui-kit';
import type { ReactNode } from 'react';

export interface HeroCrumb {
  label: string;
  href?: string;
}

/**
 * Unified page subheader used across the whole app.
 *
 * The breadcrumbs live OUTSIDE the hero, in their own strip on the page
 * background, so they look identical on every page (same spacing: the
 * strip is py-3, the breadcrumb mb-0) whether or not the page has a
 * full hero. The hero band itself (title, gold divider, caption) only
 * renders when `full` is passed — Magazine and Contacts. Pages without
 * a full hero just get the breadcrumb strip.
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
    <>
      <div className="page-crumbs">
        <MDBContainer className="py-3">
          <MDBBreadcrumb className="mb-0">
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
        </MDBContainer>
      </div>
      {full ? (
        <div className="info-hero">
          <MDBContainer className="py-5">
            <h1 className="font-serif page-hero-title">{title}</h1>
            <div className="divider-gold page-hero-divider" aria-hidden="true" />
            {caption ? <p className="page-hero-caption">{caption}</p> : null}
          </MDBContainer>
        </div>
      ) : null}
    </>
  );
}
