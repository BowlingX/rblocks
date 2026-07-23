import type { ReactNode } from 'react'

import { linkHref } from '@rblocks/core/fields'
import Link from 'next/link'

import type { HeaderProps } from '../../schemas/header.schema'

interface HeaderDesktopNavProps {
  navItems: HeaderProps['navItems']
  ctaHref: string
  ctaLabel: ReactNode
}

export function HeaderDesktopNav({
  navItems,
  ctaHref,
  ctaLabel,
}: HeaderDesktopNavProps) {
  return (
    <div className="hidden items-center gap-9 lg:flex">
      <nav className="flex gap-8">
        {navItems.map((item) => (
          <Link
            key={item.__id}
            href={linkHref(item.link) ?? '#'}
            className="text-xs font-semibold uppercase tracking-[0.16em] text-navy hover:text-gold"
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <Link
        href={ctaHref}
        className="bg-navy px-6 py-4 text-xs font-bold uppercase tracking-[0.14em] text-sand transition-colors hover:bg-gold"
      >
        {ctaLabel}
      </Link>
    </div>
  )
}
