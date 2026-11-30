'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MDBContainer, MDBRow, MDBCol, MDBCard, MDBCardBody, MDBIcon } from 'mdb-react-ui-kit';
import { progressBegin, progressEnd } from '@/lib/progress';
import CatalogPagination from './CatalogPagination';
import styles from './AccountView.module.css';
import { COUNTRIES, countryCode } from '@/lib/countries';
import { emailError } from '@/lib/validation';

type Tab = 'orders' | 'addresses' | 'account';

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending payment',
  processing: 'Processing',
  'on-hold': 'On hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
  failed: 'Failed',
};

const money = (amount: string | number | null | undefined, currency = 'USD') => {
  const n = Number(amount ?? 0);
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
};

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
};

/* ---------- shared bits ---------- */

function Notice({ kind, children }: { kind: 'error' | 'ok' | 'info'; children: React.ReactNode }) {
  return (
    <div className={`${styles.notice} ${styles[`notice_${kind}`]}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

function Field({
  label,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  return (
    <div className="mb-3 text-start">
      <label className={"form-label small " + styles.muted}>
        {label}
      </label>
      <input {...props} className={`form-control ${styles.input}`} aria-invalid={!!error} />
      {error && <p className={styles.fieldError}>{error}</p>}
    </div>
  );
}

function SessionExpired() {
  const handleSignInAgain = async (e: React.MouseEvent) => {
    e.preventDefault();
    // Clear the stale wordpress_logged_in_* cookie first — otherwise
    // /account sees the dead cookie and renders this dashboard again (loop).
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore — proceed to sign-in anyway.
    }
    window.location.href = '/account';
  };

  return (
    <Notice kind="info">
      Your session expired.{' '}
      <a href="/account" onClick={handleSignInAgain} className={styles.goldLink}>
        Sign in again
      </a>{' '}
      to continue.
    </Notice>
  );
}

function SetupNeeded({ message }: { message: string }) {
  return (
    <Notice kind="info">
      <strong className={styles.inkText}>Almost there.</strong>
      <br />
      {message}
    </Notice>
  );
}

// A 401 with reason=customer_not_found means the WordPress session is valid
// but the account has no WooCommerce customer record — not an expired session.
const isCustomerMissing = (data: any) => data?.reason === 'customer_not_found';
const noCustomerMsg =
  'You are signed in, but this account has no customer record in the store yet. Place an order or contact us and we will link it up.';

/* ---------- Loading skeletons ----------
   Shimmer placeholders shown while a section fetches. Each one approximates
   the shape of its content so the layout doesn't shift when data arrives. */

function OrdersSkeleton() {
  return (
    <div aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className={styles.skelOrderRow}>
          <div className={styles.flex1}>
            <div className={styles.skel + " " + styles.skelH1W42Mb} />
            <div className={styles.skel + " " + styles.skelH08W30} />
          </div>
          <div className={styles.skel + " " + styles.skelH09W55} />
        </div>
      ))}
    </div>
  );
}

function AddressesSkeleton() {
  return (
    <div aria-hidden="true">
      <MDBRow>
        {[0, 1].map((col) => (
          <MDBCol key={col} md="6" className="mb-4">
            <div className={styles.skel + " " + styles.skelH11W45Mb} />
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={styles.skelField}>
                <div className={styles.skel + " " + styles.skelH075W28Mb} />
                <div className={styles.skel + " " + styles.skelH29} />
              </div>
            ))}
          </MDBCol>
        ))}
      </MDBRow>
      <div className={styles.skel + " " + styles.skelH275W11} />
    </div>
  );
}

function AccountSkeleton() {
  return (
    <div aria-hidden="true" className={styles.maxW560}>
      <div className={styles.grid2 + " " + styles.mb1}>
        {[0, 1].map((i) => (
          <div key={i} className={styles.skelField + " " + styles.mb0}>
            <div className={styles.skel + " " + styles.skelH075W35Mb} />
            <div className={styles.skel + " " + styles.skelH29} />
          </div>
        ))}
      </div>
      <div className={styles.skelField}>
        <div className={styles.skel + " " + styles.skelH075W30Mb} />
        <div className={styles.skel + " " + styles.skelH29} />
      </div>
      <div className={styles.skel + " " + styles.skelH11W40M} />
      <div className={styles.grid2}>
        {[0, 1].map((i) => (
          <div key={i} className={styles.skelField + " " + styles.mb0}>
            <div className={styles.skel + " " + styles.skelH075W40Mb} />
            <div className={styles.skel + " " + styles.skelH29} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Orders ---------- */

type OrderSummary = {
  id: number;
  number: string;
  date: string;
  status: string;
  total: string;
  currency: string;
  items: { name: string; quantity: number; total: string }[];
};

function OrdersTab() {
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [orderPage, setOrderPage] = useState(1);
  const [orderTotalPages, setOrderTotalPages] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [setup, setSetup] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailBusy, setDetailBusy] = useState(false);

  useEffect(() => {
    (async () => {
      progressBegin();
      try {
        const res = await fetch(`/api/account/orders?page=${orderPage}`);
        const data = await res.json();
        if (res.status === 401) return isCustomerMissing(data) ? setError(noCustomerMsg) : setExpired(true);
        if (!data.ok) {
          if (res.status === 503) return setSetup(data.error);
          return setError(data.error ?? 'Could not load orders.');
        }
        setOrders(data.orders);
        setOrderTotalPages(data.totalPages ?? 1);
        setOpenId(null);
        setDetail(null);
      } catch {
        setError('Could not reach the store. Please try again.');
      } finally {
        progressEnd();
      }
    })();
  }, [orderPage]);

  const toggle = async (id: number) => {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    setDetail(null);
    setDetailBusy(true);
    try {
      const res = await fetch(`/api/account/orders/${id}`);
      const data = await res.json();
      if (data.ok) setDetail(data.order);
    } catch {
      /* keep list usable */
    } finally {
      setDetailBusy(false);
    }
  };

  if (expired) return <SessionExpired />;
  if (setup) return <SetupNeeded message={setup} />;
  if (error) return <Notice kind="error">{error}</Notice>;
  if (!orders) return <OrdersSkeleton />;
  if (!orders.length)
    return (
      <Notice kind="info">
        No orders yet. When you check out, your order history will appear here.
      </Notice>
    );

  const statusClass = (s: string) =>
    s === 'completed'
      ? styles.stCompleted
      : s === 'processing' || s === 'on-hold'
        ? styles.stProcessing
        : s === 'cancelled' || s === 'refunded' || s === 'failed'
          ? styles.stCancelled
          : styles.stPending;

  return (
    <div>
      {orders.map((o) => (
        <div key={o.id} className={styles.orderWrap}>
          <button type="button" className={styles.orderRow} onClick={() => toggle(o.id)} aria-expanded={openId === o.id}>
            <span className={styles.orderMain}>
              <strong className={styles.orderNum}>Order #{o.number}</strong>
              <span className={styles.orderMeta}>
                {fmtDate(o.date)} · {o.items.reduce((n, i) => n + i.quantity, 0)} items
              </span>
            </span>
            <span className={styles.orderSide}>
              <span className={`${styles.status} ${statusClass(o.status)}`}>
                {STATUS_LABEL[o.status] ?? o.status}
              </span>
              <strong className={styles.orderTotal}>{money(o.total, o.currency)}</strong>
              <MDBIcon fas icon={openId === o.id ? 'chevron-up' : 'chevron-down'} className={styles.orderChevron} />
            </span>
          </button>
          {openId === o.id && (
            <div className={styles.orderDetail}>
              {detailBusy && <p className={styles.muted}>Loading…</p>}
              {detail && (
                <>
                  <div className={styles.detailGrid}>
                    <div>
                      <h4 className={styles.detailH}>Items</h4>
                      {detail.items.map((it: any, i: number) => (
                        <div key={i} className={styles.lineItem}>
                          <span>
                            {it.name} <span className={styles.muted}>× {it.quantity}</span>
                          </span>
                          <span>{money(it.total, detail.currency)}</span>
                        </div>
                      ))}
                    </div>
                    <div>
                      <h4 className={styles.detailH}>Totals</h4>
                      <div className={styles.lineItem}>
                        <span className={styles.muted}>Payment</span>
                        <span>{detail.payment_method || '—'}</span>
                      </div>
                      {detail.shipping_total != null && (
                        <div className={styles.lineItem}>
                          <span className={styles.muted}>Shipping</span>
                          <span>{money(detail.shipping_total, detail.currency)}</span>
                        </div>
                      )}
                      {detail.tax_total != null && Number(detail.tax_total) > 0 && (
                        <div className={styles.lineItem}>
                          <span className={styles.muted}>Tax</span>
                          <span>{money(detail.tax_total, detail.currency)}</span>
                        </div>
                      )}
                      <div className={`${styles.lineItem} ${styles.lineTotal}`}>
                        <span>Total</span>
                        <span>{money(detail.total, detail.currency)}</span>
                      </div>
                    </div>
                  </div>
                  {(detail.shipping?.address_1 || detail.billing?.address_1) && (
                    <div className={styles.detailGrid}>
                      {detail.shipping?.address_1 && (
                        <div>
                          <h4 className={styles.detailH}>Ship to</h4>
                          <p className={styles.addrText}>
                            {detail.shipping.first_name} {detail.shipping.last_name}
                            <br />
                            {detail.shipping.address_1}
                            {detail.shipping.address_2 && <>, {detail.shipping.address_2}</>}
                            <br />
                            {detail.shipping.city}, {detail.shipping.state} {detail.shipping.postcode}
                          </p>
                        </div>
                      )}
                      {detail.billing?.address_1 && (
                        <div>
                          <h4 className={styles.detailH}>Bill to</h4>
                          <p className={styles.addrText}>
                            {detail.billing.first_name} {detail.billing.last_name}
                            <br />
                            {detail.billing.address_1}
                            {detail.billing.address_2 && <>, {detail.billing.address_2}</>}
                            <br />
                            {detail.billing.city}, {detail.billing.state} {detail.billing.postcode}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      ))}
      <CatalogPagination
        page={orderPage}
        totalPages={orderTotalPages}
        params={{}}
        onPage={setOrderPage}
      />
    </div>
  );
}

/* ---------- Addresses ---------- */

const ADDR_FIELDS: { key: string; label: string; half?: boolean }[] = [
  { key: 'first_name', label: 'First name', half: true },
  { key: 'last_name', label: 'Last name', half: true },
  { key: 'company', label: 'Company (optional)' },
  { key: 'address_1', label: 'Street address' },
  { key: 'address_2', label: 'Apartment, suite, etc. (optional)' },
  { key: 'city', label: 'City', half: true },
  { key: 'state', label: 'State / Province', half: true },
  { key: 'postcode', label: 'ZIP / Postcode', half: true },
  { key: 'country', label: 'Country', half: true },
  { key: 'phone', label: 'Phone' },
];

function AddressForm({
  title,
  value,
  onChange,
}: {
  title: string;
  value: Record<string, string>;
  onChange: (v: Record<string, string>) => void;
}) {
  return (
    <div>
      <h3 className={styles.formH}>{title}</h3>
      <div className={styles.grid2}>
        {ADDR_FIELDS.map((f) => (
          <div key={f.key} className={f.half ? '' : styles.span2}>
            {f.key === 'country' ? (
              <div className="mb-3 text-start">
                <label className={"form-label small " + styles.muted}>
                  {f.label}
                </label>
                <select
                  className={`form-control ${styles.input}`}
                  value={countryCode(value[f.key] ?? '')}
                  onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}>
                  <option value="">Select country</option>
                  {COUNTRIES.map(([code, name]) => (
                    <option key={code} value={code}>{name}</option>
                  ))}
                </select>
              </div>
            ) : (
              <Field
                label={f.label}
                value={value[f.key] ?? ''}
                onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
                autoComplete={f.key === 'address_1' ? 'street-address' : undefined}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function AddressesTab() {
  const [billing, setBilling] = useState<Record<string, string> | null>(null);
  const [shipping, setShipping] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [setup, setSetup] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    (async () => {
      progressBegin();
      try {
        const res = await fetch('/api/account/customer');
        const data = await res.json();
        if (res.status === 401) return isCustomerMissing(data) ? setError(noCustomerMsg) : setExpired(true);
        if (!data.ok) {
          if (res.status === 503) return setSetup(data.error);
          return setError(data.error ?? 'Could not load addresses.');
        }
        setBilling(data.customer.billing ?? {});
        setShipping(data.customer.shipping ?? {});
      } catch {
        setError('Could not reach the store. Please try again.');
      } finally {
        progressEnd();
      }
    })();
  }, []);

  const save = async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    progressBegin();
    try {
      const res = await fetch('/api/account/customer', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ billing, shipping }),
      });
      const data = await res.json();
      if (res.status === 401) return isCustomerMissing(data) ? setError(noCustomerMsg) : setExpired(true);
      if (!data.ok) return setError(data.error ?? 'Could not save addresses.');
      setBilling(data.customer.billing ?? {});
      setShipping(data.customer.shipping ?? {});
      setSaved(true);
    } catch {
      setError('Could not reach the store. Please try again.');
    } finally {
      setBusy(false);
      progressEnd();
    }
  };

  if (expired) return <SessionExpired />;
  if (setup) return <SetupNeeded message={setup} />;
  if (error && !billing) return <Notice kind="error">{error}</Notice>;
  if (!billing || !shipping) return <AddressesSkeleton />;

  return (
    <div>
      {error && <Notice kind="error">{error}</Notice>}
      {saved && <Notice kind="ok">Addresses saved.</Notice>}
      <MDBRow>
        <MDBCol md="6" className="mb-4">
          <AddressForm title="Billing address" value={billing} onChange={(v) => { setBilling(v); setSaved(false); }} />
        </MDBCol>
        <MDBCol md="6" className="mb-4">
          <AddressForm title="Shipping address" value={shipping} onChange={(v) => { setShipping(v); setSaved(false); }} />
        </MDBCol>
      </MDBRow>
      <button type="button" className="btn-gold" disabled={busy} onClick={save}>
        {busy ? 'Saving…' : 'Save addresses'}
      </button>
    </div>
  );
}

/* ---------- Account details ---------- */

function AccountTab() {
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [email, setEmail] = useState('');
  const [pw1, setPw1] = useState('');
  const [pw2, setPw2] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setup, setSetup] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; pw1?: string; pw2?: string }>({});

  useEffect(() => {
    (async () => {
      progressBegin();
      try {
        const res = await fetch('/api/account/customer');
        const data = await res.json();
        if (res.status === 401) return isCustomerMissing(data) ? setError(noCustomerMsg) : setExpired(true);
        if (!data.ok) {
          if (res.status === 503) return setSetup(data.error);
          return setError(data.error ?? 'Could not load account details.');
        }
        setFirst(data.customer.first_name ?? '');
        setLast(data.customer.last_name ?? '');
        setEmail(data.customer.email ?? '');
        setLoaded(true);
      } catch {
        setError('Could not reach the store. Please try again.');
      } finally {
        progressEnd();
      }
    })();
  }, []);

  const save = async () => {
    setError(null);
    setSaved(false);
    // Standard inline validation (lib/validation.ts) — field errors under
    // the inputs, the same wording as the reset-password form.
    const fe: { email?: string; pw1?: string; pw2?: string } = {};
    const ee = emailError(email);
    if (ee) fe.email = ee;
    if (pw1 || pw2) {
      if (pw1.length < 8) fe.pw1 = 'Password must be at least 8 characters.';
      if (pw1 !== pw2) fe.pw2 = 'Passwords do not match.';
    }
    setFieldErrors(fe);
    if (Object.keys(fe).length) return;
    setBusy(true);
    progressBegin();
    try {
      const payload: Record<string, string> = { first_name: first, last_name: last, email };
      if (pw1) payload.password = pw1;
      const res = await fetch('/api/account/customer', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.status === 401) return isCustomerMissing(data) ? setError(noCustomerMsg) : setExpired(true);
      if (!data.ok) return setError(data.error ?? 'Could not save details.');
      setFirst(data.customer.first_name ?? '');
      setLast(data.customer.last_name ?? '');
      setEmail(data.customer.email ?? '');
      setPw1('');
      setPw2('');
      setSaved(true);
    } catch {
      setError('Could not reach the store. Please try again.');
    } finally {
      setBusy(false);
      progressEnd();
    }
  };

  if (expired) return <SessionExpired />;
  if (setup) return <SetupNeeded message={setup} />;
  if (error && !loaded) return <Notice kind="error">{error}</Notice>;
  if (!loaded) return <AccountSkeleton />;

  return (
    <>
      {error && <Notice kind="error">{error}</Notice>}
      {saved && <Notice kind="ok">Details saved.</Notice>}
      <div className={styles.grid2}>
        <Field label="First name" value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="given-name" />
        <Field label="Last name" value={last} onChange={(e) => setLast(e.target.value)} autoComplete="family-name" />
      </div>
      <Field label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" error={fieldErrors.email} />
      <h3 className={styles.formH + " " + styles.mt175}>Change password</h3>
      <p className={"small mb-3 " + styles.muted}>
        Leave blank to keep your current password.
      </p>
      <div className={styles.grid2}>
        <Field label="New password" type="password" value={pw1} onChange={(e) => setPw1(e.target.value)} autoComplete="new-password" error={fieldErrors.pw1} />
        <Field label="Confirm new password" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" error={fieldErrors.pw2} />
      </div>
      <button type="button" className="btn-gold mt-2" disabled={busy} onClick={save}>
        {busy ? 'Saving…' : 'Save changes'}
      </button>
    </>
  );
}

/* ---------- Dashboard ---------- */

export default function AccountDashboard() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('orders');
  const [signingOut, setSigningOut] = useState(false);

  /* Top tab slider: the tab list scrolls horizontally; the arrows nudge
     it and disable at the ends. */
  const listRef = useRef<HTMLElement | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const updateArrows = () => {
    const el = listRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 0);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  };
  useEffect(() => {
    updateArrows();
    const el = listRef.current;
    if (!el) return;
    el.addEventListener('scroll', updateArrows, { passive: true });
    window.addEventListener('resize', updateArrows);
    return () => {
      el.removeEventListener('scroll', updateArrows);
      window.removeEventListener('resize', updateArrows);
    };
  }, []);
  const scrollTabs = (dir: 1 | -1) => {
    listRef.current?.scrollBy({ left: dir * 220, behavior: 'smooth' });
  };

  const signOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    progressBegin();
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      progressEnd();
    }
    router.refresh();
  };

  return (
    <>
      <MDBContainer className="py-5">
        <div className={styles.tabSlider}>
          <button
            type="button"
            className={styles.sliderArrow}
            aria-label="Scroll account menu left"
            onClick={() => scrollTabs(-1)}
            disabled={!canLeft}
          >
            <MDBIcon fas icon="chevron-left" />
          </button>
          <nav className={styles.tabList} ref={listRef} aria-label="Account sections">
            {(
              [
                ['orders', 'Orders', 'box-open'],
                ['addresses', 'Addresses', 'location-dot'],
                ['account', 'Account details', 'user'],
              ] as const
            ).map(([key, label, icon]) => (
              <button
                key={key}
                type="button"
                aria-current={tab === key ? 'page' : undefined}
                className={`${styles.sideItem} ${tab === key ? styles.sideActive : ''}`}
                onClick={(e) => {
                  setTab(key);
                  e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
                }}
              >
                <MDBIcon fas fixed icon={icon} className={styles.sideIcon} />
                {label}
              </button>
            ))}
            <button
              type="button"
              className={styles.sideItem}
              onClick={signOut}
              disabled={signingOut}
            >
              <MDBIcon fas fixed icon="arrow-right-from-bracket" className={styles.sideIcon} />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </nav>
          <button
            type="button"
            className={styles.sliderArrow}
            aria-label="Scroll account menu right"
            onClick={() => scrollTabs(1)}
            disabled={!canRight}
          >
            <MDBIcon fas icon="chevron-right" />
          </button>
        </div>
        <MDBCard className={styles.card}>
          <MDBCardBody className={`${styles.cardBody} p-4 p-md-5`}>
            {tab === 'orders' && <OrdersTab />}
            {tab === 'addresses' && <AddressesTab />}
            {tab === 'account' && <AccountTab />}
          </MDBCardBody>
        </MDBCard>
        <p className={"small my-3 " + styles.muted}>
          Need help?{' '}
          <Link href="/contacts" className={styles.goldLink}>
            Contact us
          </Link>
        </p>
      </MDBContainer>
    </>
  );
}
