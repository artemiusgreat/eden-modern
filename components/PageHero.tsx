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
 */
export default function PageHero({
  crumbs,
  title,
  caption,
}: {
  crumbs: HeroCrumb[];
  title: string;
  caption?: ReactNode;
}) {
  // title / caption are kept in the props so existing callers don't
  // change; the hero no longer renders them.
  void title;
  void caption;
  return (
    <div className="info-hero">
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
  );
}
