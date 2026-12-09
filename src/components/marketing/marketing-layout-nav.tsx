'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Navigation } from 'lucide-react';
import { GlobalFeedbackButton } from '@/components/feedback/global-feedback-dialog';
import { logoutFounderAction } from '@/app/actions/auth';
import { clearActiveBmuSession } from '@/lib/auth/session-store';
import { FC_CONTAINER } from '@/components/marketing/editorial-kit';

export type RegionalEdition = 'GLOBAL' | 'IE' | 'UK';

export interface MarketingHeaderProps {
  active?:
    | 'home'
    | 'product'
    | 'grants-covered'
    | 'tools'
    | 'modules'
    | 'pricing'
    | 'grants'
    | 'founder'
    | 'cohorts'
    | string;
  edition?: RegionalEdition;
  onSwitchEdition?: (edition: RegionalEdition) => void;
}

export function FocusBrandWordmark({
  dark = false,
  href = '/',
}: {
  dark?: boolean;
  href?: string;
}) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
          dark
            ? 'bg-emerald-500 text-slate-950'
            : 'bg-slate-900 text-white'
        }`}
      >
        <Navigation className="h-3.5 w-3.5" />
      </span>
      <span
        className={`text-[15px] font-semibold tracking-tight ${
          dark ? 'text-white' : 'text-slate-900'
        }`}
      >
        Startup Preflight
      </span>
    </Link>
  );
}

export function MarketingHeader({
  active: activeProp,
  edition: editionProp,
  onSwitchEdition,
}: MarketingHeaderProps = {}) {
  const pathname = usePathname() || '/';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Initial render must be deterministic on server AND client (no cookie/localStorage reads),
  // otherwise the brand/home href hydrates as "/" on the server but "/ie" on the client.
  const getEditionFromPath = (path: string): RegionalEdition | null => {
    if (path === '/ie' || path.startsWith('/ie/')) return 'IE';
    if (path === '/uk' || path.startsWith('/uk/')) return 'UK';
    return null;
  };

  const [currentEdition, setCurrentEdition] = useState<RegionalEdition>(
    () => editionProp ?? getEditionFromPath(pathname) ?? 'GLOBAL'
  );

  useEffect(() => {
    if (editionProp) {
      setCurrentEdition(editionProp);
      return;
    }
    const fromPath = getEditionFromPath(window.location.pathname);
    if (fromPath) {
      setCurrentEdition(fromPath);
      return;
    }
    // Post-hydration: apply the visitor's saved/geo region preference
    const match = document.cookie.match(/(?:^|; )spf_region=([^;]*)/);
    const val = match
      ? decodeURIComponent(match[1])
      : window.localStorage.getItem('spf_region');
    if (val === 'IE') setCurrentEdition('IE');
    else if (val === 'GB' || val === 'UK') setCurrentEdition('UK');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editionProp]);

  const handleEditionClick = (target: RegionalEdition) => {
    setCurrentEdition(target);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('spf_edition_manual', target);
      const regionCode =
        target === 'IE' ? 'IE' : target === 'UK' ? 'GB' : 'US';
      document.cookie = `spf_region=${regionCode}; path=/; max-age=7776000; SameSite=Lax`;
      document.cookie = `bmu_region=${regionCode}; path=/; max-age=7776000; SameSite=Lax`;
      window.localStorage.setItem('spf_region', regionCode);
      window.dispatchEvent(
        new CustomEvent('spf:edition-change', { detail: target })
      );
    }
    if (onSwitchEdition) {
      onSwitchEdition(target);
    }
  };

  const isLandingPage =
    pathname === '/' || pathname === '/ie' || pathname === '/uk';
  const homeHref =
    currentEdition === 'IE' ? '/ie' : currentEdition === 'UK' ? '/uk' : '/';

  const getSectionHref = (sectionId: string) => {
    if (isLandingPage) {
      return `#${sectionId}`;
    }
    return `${homeHref === '/' ? '' : homeHref}/#${sectionId}`;
  };

  const resolvedActive = (() => {
    if (activeProp) return activeProp;
    if (pathname.startsWith('/grants')) return 'grants';
    if (pathname === '/cohorts') return 'cohorts';
    if (pathname === '/demo' || pathname === '/cohorts/demo') return 'demo';
    if (pathname.startsWith('/tools')) return 'tools';
    return '';
  })();

  const navItems = [
    {
      key: 'home',
      label: 'How it works',
      href: getSectionHref('journey'),
      isAnchor: isLandingPage,
    },
    {
      key: 'grants',
      label: 'Grants',
      href: '/grants',
      isAnchor: false,
    },
    {
      key: 'cohorts',
      label: 'Cohorts',
      href: '/cohorts',
      isAnchor: false,
    },
    {
      key: 'demo',
      label: 'Demos',
      href: '/demo',
      isAnchor: false,
    },
    {
      key: 'pricing',
      label: 'Pricing',
      href: getSectionHref('pricing'),
      isAnchor: isLandingPage,
    },
  ];

  const renderRegionSwitcher = (closeMobile = false) => (
    <div
      className="flex items-center rounded-xl bg-[#F6F7F6] p-1"
      aria-label="Select regional edition"
    >
      {(
        [
          ['IE', 'IE', '/ie'],
          ['UK', 'UK', '/uk'],
          ['GLOBAL', 'Global', '/'],
        ] as [RegionalEdition, string, string][]
      ).map(([ed, label, route]) => {
        const isSelected = currentEdition === ed;
        const baseCls = `rounded-lg px-2.5 py-1 text-xs font-medium transition ${
          isSelected
            ? 'bg-white text-slate-900 shadow-[0_0_0_1px_#E8EAE8]'
            : 'text-slate-500 hover:text-slate-900'
        }`;

        if (isLandingPage) {
          return (
            <Link
              key={ed}
              href={route}
              onClick={() => {
                handleEditionClick(ed);
                if (closeMobile) setMobileMenuOpen(false);
              }}
              className={baseCls}
            >
              {label}
            </Link>
          );
        }

        return (
          <button
            key={ed}
            type="button"
            onClick={() => {
              handleEditionClick(ed);
              if (closeMobile) setMobileMenuOpen(false);
            }}
            className={baseCls}
          >
            {label}
          </button>
        );
      })}
    </div>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8EAE8] bg-white/95 backdrop-blur print:hidden">
      <div
        className={`${FC_CONTAINER} flex h-16 items-center justify-between gap-6`}
      >
        <FocusBrandWordmark href={homeHref} />

        {/* Desktop Links */}
        <nav className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const isCurrent = resolvedActive === item.key;
            const cls = `rounded-lg px-3 py-2 text-sm transition ${
              isCurrent
                ? 'font-medium text-slate-900'
                : 'text-slate-600 hover:text-slate-900'
            }`;

            if (item.isAnchor) {
              return (
                <a key={item.key} href={item.href} className={cls}>
                  {item.label}
                </a>
              );
            }

            return (
              <Link key={item.key} href={item.href} className={cls}>
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Right Actions */}
        <div className="hidden items-center gap-3 lg:flex">
          {renderRegionSwitcher()}
          <Link
            href="/login"
            onClick={async (e) => {
              e.preventDefault();
              clearActiveBmuSession();
              try {
                await logoutFounderAction();
              } catch {
                // Ignore logout errors before navigating to /login
              }
              window.location.href = '/login';
            }}
            className="px-2 text-sm font-medium text-slate-600 transition hover:text-slate-900"
          >
            Log in
          </Link>
          <Link
            href="/register"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Start Free
          </Link>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-700 hover:bg-[#F6F7F6] lg:hidden"
          aria-label="Toggle menu"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-[#E8EAE8] bg-white px-5 pb-5 pt-3 lg:hidden">
          {navItems.map((item) => {
            const cls =
              'block rounded-xl px-3 py-3 text-[15px] text-slate-700 hover:bg-[#F6F7F6]';
            if (item.isAnchor) {
              return (
                <a
                  key={item.key}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cls}
                >
                  {item.label}
                </a>
              );
            }
            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cls}
              >
                {item.label}
              </Link>
            );
          })}

          <div className="mt-3 flex items-center justify-between gap-3 px-3">
            {renderRegionSwitcher(true)}
            <Link
              href="/login"
              onClick={async (e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                clearActiveBmuSession();
                try {
                  await logoutFounderAction();
                } catch {
                  // Ignore logout errors before navigating to /login
                }
                window.location.href = '/login';
              }}
              className="text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Log in
            </Link>
          </div>

          <Link
            href="/register"
            onClick={() => setMobileMenuOpen(false)}
            className="mt-4 block rounded-xl bg-slate-900 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-slate-800"
          >
            Start Free
          </Link>
        </div>
      )}
    </header>
  );
}

export function MarketingFooter() {
  const columns: [string, [string, string][]][] = [
    [
      'Product',
      [
        ['How it works', '/#journey'],
        ['Pricing', '/#pricing'],
        ['Start free', '/register'],
        ['Redeem code', '/redeem'],
      ],
    ],
    [
      'Grants & tools',
      [
        ['Directory', '/grants'],
        ['Ireland', '/grants#IE'],
        ['United Kingdom', '/grants#UK'],
        ['Equity split calculator', '/tools/equity-split-calculator'],
      ],
    ],
    [
      'Company',
      [
        ['About the founder', '/about-founder'],
        ['Cohorts', '/cohorts'],
        ['Media kit', '/media-kit'],
      ],
    ],
    [
      'Legal',
      [
        ['Privacy', '/privacy'],
        ['Terms', '/terms'],
      ],
    ],
  ];

  return (
    <footer className="border-t border-[#E8EAE8] bg-white print:hidden">
      <div
        className={`${FC_CONTAINER} grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,1fr)]`}
      >
        <div>
          <FocusBrandWordmark href="/" />
          <p className="mt-4 max-w-[240px] text-sm leading-relaxed text-slate-500">
            Plain questions in. A fundable plan out.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-1.5 text-xs">
            <Link
              href="/ie"
              className="rounded-lg border border-[#E8EAE8] px-2.5 py-1 text-slate-600 transition hover:bg-[#F6F7F6] hover:text-slate-900"
            >
              Ireland
            </Link>
            <Link
              href="/uk"
              className="rounded-lg border border-[#E8EAE8] px-2.5 py-1 text-slate-600 transition hover:bg-[#F6F7F6] hover:text-slate-900"
            >
              UK
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-[#E8EAE8] px-2.5 py-1 text-slate-600 transition hover:bg-[#F6F7F6] hover:text-slate-900"
            >
              Global
            </Link>
          </div>
        </div>

        {columns.map(([heading, links]) => (
          <div key={heading}>
            <div className="text-sm font-medium text-slate-900">{heading}</div>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-500">
              {links.map(([label, href]) => (
                <li key={label}>
                  <Link href={href} className="transition hover:text-slate-900">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-[#E8EAE8]">
        <div
          className={`${FC_CONTAINER} flex flex-col gap-2 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between`}
        >
          <span>
            © <span className="fc-num">{new Date().getFullYear()}</span> Startup
            Preflight
          </span>
          <div className="flex items-center gap-4">
            <GlobalFeedbackButton variant="nav-link" />
            <span>Dublin, Ireland</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
