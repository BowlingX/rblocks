import Link from 'next/link'

import type { HeaderProps } from '@/lib/cms/schemas/header.schema'

import { hrefOf, linkHref } from '@/lib/cms/routing'

import { HeaderDesktopNav } from './HeaderDesktopNav'
import { HeaderMobileNav } from './HeaderMobileNav'
import { HeaderTopBar } from './HeaderTopBar'

const NO_ITEMS: HeaderProps['navItems'] = []

export function Header({
  brand,
  navItems = NO_ITEMS,
  cta,
  topBar,
}: HeaderProps) {
  const homeHref = linkHref(brand.homeLink) ?? '/'
  const ctaHref = hrefOf(cta.link)

  return (
    <div className="sticky top-0 z-50 border-b border-navy/15 bg-sand/90 backdrop-blur">
      {topBar.enabled ? <HeaderTopBar topBar={topBar} /> : null}
      <div className="mx-auto flex h-[78px] max-w-7xl items-center justify-between gap-6 px-6">
        <Link href={homeHref} className="flex flex-col gap-[3px]">
          <span className="font-display text-[26px] leading-none tracking-[0.24em] text-navy">
            {brand.name}
          </span>
          <span className="text-[8px] font-bold tracking-[0.4em] text-gold uppercase">
            {brand.eyebrow}
          </span>
        </Link>
        <HeaderDesktopNav
          navItems={navItems}
          ctaHref={ctaHref}
          ctaLabel={cta.label}
        />
        <HeaderMobileNav
          navItems={navItems}
          ctaHref={ctaHref}
          ctaLabel={cta.label}
          phone={topBar.phone}
          email={topBar.email}
        />
      </div>
    </div>
  )
}
