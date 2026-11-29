'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MDBNavbar,
  MDBNavbarBrand,
  MDBNavbarToggler,
  MDBCollapse,
  MDBNavbarNav,
  MDBNavbarItem,
  MDBNavbarLink,
  MDBBtn,
  MDBBadge,
  MDBIcon,
  MDBInputGroup,
} from 'mdb-react-ui-kit';
import { useCart } from './cart/CartProvider';
import styles from './SiteNavbar.module.css';

interface MenuLink {
  name: string;
  href: string;
  /** Rendered as the gold "shop all" footer link of the dropdown. */
  highlight?: boolean;
}

interface MenuGroup {
  /** Small heading above the group's links; null for an ungrouped list. */
  label: string | null;
  links: MenuLink[];
}

interface MenuEntry {
  name: string;
  href: string;
  groups: MenuGroup[];
}

/* Curated pillars: the site focuses on fragrances and skincare, so the menu
   is editorial rather than the raw top-level WP categories. Slugs are the
   stable SEO identifiers; the "shop all" catalog link uses category ids
   (89 = Perfumes & Colognes, 92 = Home Fragrances). */
const MENU: MenuEntry[] = [
  {
    name: 'Fragrances',
    href: '/catalog?category=perfumes-colognes',
    groups: [
      {
        label: null,
        links: [
          { name: 'Perfumes & Colognes', href: '/catalog?category=perfumes-colognes' },
          { name: 'Home Fragrances', href: '/catalog?category=home-fragrances' },
          { name: 'Shop all fragrances', href: '/catalog?category=89,92', highlight: true },
        ],
      },
    ],
  },
  {
    name: 'Skincare',
    href: '/catalog?category=skin-care-cosmetics',
    groups: [
      {
        label: 'Face',
        links: [
          { name: 'All Skincare', href: '/catalog?category=skin-care-cosmetics' },
          { name: 'Facial Cleansers', href: '/catalog?category=facial-cleansers' },
          { name: 'Eye Creams', href: '/catalog?category=eye-creams' },
          { name: 'Masks & Peels', href: '/catalog?category=skin-care-masks-peels' },
          { name: 'Lip Treatments', href: '/catalog?category=lip-balms-treatments' },
        ],
      },
      {
        label: 'Body',
        links: [
          { name: 'Bath & Body', href: '/catalog?category=bath-body' },
          { name: 'Lotions & Moisturizers', href: '/catalog?category=lotions-moisturizers' },
        ],
      },
    ],
  },
];

export default function SiteNavbar() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const router = useRouter();
  const { cart, setDrawerOpen } = useCart();

  useEffect(() => {
    const savedTheme = window.localStorage.getItem('theme');
    const initialTheme = savedTheme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = initialTheme;
    setTheme(initialTheme);
  }, []);

  const toggleTheme = () => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      window.localStorage.setItem('theme', next);
      return next;
    });
  };

  /** Close the mobile menu and any open desktop dropdown. The navbar
      persists across SPA navigations, so without blurring, :focus-within
      would keep a dropdown open on the new page. */
  const closeAll = () => {
    setOpen(false);
    (document.activeElement as HTMLElement | null)?.blur?.();
  };

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      closeAll();
      router.push(`/catalog?search=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <MDBNavbar expand="xl" className={styles.navbar} sticky>
      <div className={`${styles.navbarInner} container`}>
        <Link href="/" className="mr-5">
          <MDBNavbarBrand tag="span" className={styles.brand}>
            Indemos<small>Beauty & Fragrance</small>
          </MDBNavbarBrand>
        </Link>
        <MDBNavbarToggler
          aria-controls="lux-navbar"
          aria-expanded={open}
          aria-label="Toggle navigation"
          onClick={() => setOpen(!open)}
          className="ms-auto">
          <MDBIcon fas icon="bars" />
        </MDBNavbarToggler>
        <MDBCollapse navbar open={open} id="lux-navbar" className={styles.menu}>
          <div className={`d-flex align-items-center ${styles.menuRow}`}>
            <MDBNavbarNav className={`${styles.links} w-auto`}>
              {MENU.map((entry) => (
                <MDBNavbarItem key={entry.name} className={styles.dropWrap}>
                  <Link href={entry.href}>
                    <MDBNavbarLink tag="span" className={styles.navLink} onClick={closeAll}>
                      {entry.name}
                      <MDBIcon fas icon="chevron-down" className={"ms-2 " + styles.chevronSm} />
                    </MDBNavbarLink>
                  </Link>
                  <div className={styles.dropMenu}>
                    {entry.groups.map((g, gi) => (
                      <div key={gi} className={styles.dropGroup}>
                        {g.label && <p className={styles.dropLabel}>{g.label}</p>}
                        {g.links.map((l) => (
                          <Link
                            key={l.name}
                            href={l.href}
                            onClick={closeAll}
                            className={l.highlight ? styles.dropAll : undefined}>
                            {l.name}
                            {l.highlight && <MDBIcon fas icon="arrow-right" className="ms-1" />}
                          </Link>
                        ))}
                      </div>
                    ))}
                  </div>
                </MDBNavbarItem>
              ))}
              <MDBNavbarItem>
                <Link href="/product-finder">
                  <MDBNavbarLink tag="span" className={styles.navLink} onClick={closeAll}>
                    Finder
                  </MDBNavbarLink>
                </Link>
              </MDBNavbarItem>
              <MDBNavbarItem>
                <Link href="/magazine">
                  <MDBNavbarLink tag="span" className={styles.navLink} onClick={closeAll}>
                    Magazine
                  </MDBNavbarLink>
                </Link>
              </MDBNavbarItem>
            </MDBNavbarNav>

            <form className={`${styles.searchShell} me-2`} role="search" onSubmit={submitSearch}>
              <MDBInputGroup>
                <input
                  type="search"
                  className="form-control h-100"
                  placeholder="Search products"
                  aria-label="Search products"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)} />
                <button type="submit" className={styles.searchBtn}>
                  <MDBIcon fas icon="magnifying-glass" />
                </button>
              </MDBInputGroup>
            </form>

            <div className={styles.actions}>
              <Link href="/catalog?on_sale=1" className={`btn-outline-noir ${styles.cta}`} onClick={closeAll}>
                Shop Sale
              </Link>
              <MDBBtn
                color="link"
                className={styles.iconBtn}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                onClick={toggleTheme}>
                <MDBIcon fas icon={theme === 'dark' ? 'sun' : 'moon'} />
              </MDBBtn>
              <Link href="/account" onClick={closeAll}>
                <MDBBtn tag="span" color="link" className={styles.iconBtn} aria-label="My account">
                  <MDBIcon far icon="user" />
                </MDBBtn>
              </Link>
              <MDBBtn
                color="link"
                className={`${styles.iconBtn} px-2`}
                aria-label="Open shopping bag"
                onClick={() => {
                  closeAll();
                  setDrawerOpen(true);
                }}>
                <MDBIcon fas icon="bag-shopping" />
                {cart && cart.items_count > 0 && (
                  <MDBBadge color="danger" className={`ms-2 position-static ${styles.cartCount}`}>
                    {cart.items_count}
                  </MDBBadge>
                )}
              </MDBBtn>
            </div>
          </div>
        </MDBCollapse>
      </div>
    </MDBNavbar>
  );
}
