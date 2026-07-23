'use client'

import { type ReactNode, useCallback, useState } from 'react'

import { Collapsible } from '@base-ui/react/collapsible'
import { linkHref } from '@rblocks/core/fields'
import { cx } from 'cva'
import Link from 'next/link'

import type { HeaderProps } from '../../schemas/header.schema'

interface HeaderMobileNavProps {
  navItems: HeaderProps['navItems']
  ctaHref: string
  ctaLabel: ReactNode
  phone: string
  email: string
}

export function HeaderMobileNav({
  navItems,
  ctaHref,
  ctaLabel,
  phone,
  email,
}: HeaderMobileNavProps) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} className="lg:hidden">
      <Collapsible.Trigger
        aria-label="Menu"
        className="flex h-[46px] w-[46px] flex-col items-center justify-center gap-[5px] border border-navy/20"
      >
        <span
          className={cx(
            'h-0.5 w-5 bg-navy transition-transform duration-200',
            open && 'translate-y-[7px] rotate-45',
          )}
        />
        <span
          className={cx(
            'h-0.5 w-5 bg-navy transition-opacity duration-200',
            open && 'opacity-0',
          )}
        />
        <span
          className={cx(
            'h-0.5 w-5 bg-navy transition-transform duration-200',
            open && '-translate-y-[7px] -rotate-45',
          )}
        />
      </Collapsible.Trigger>

      <Collapsible.Panel className="absolute inset-x-0 top-full h-[var(--collapsible-panel-height)] overflow-hidden border-t border-navy/10 bg-sand transition-[height] duration-300 ease-out data-[ending-style]:h-0 data-[starting-style]:h-0">
        <nav className="flex flex-col px-6 pb-8 pt-2">
          {navItems.map((item) => (
            <Link
              key={item.__id}
              href={linkHref(item.link) ?? '#'}
              onClick={close}
              className="border-b border-navy/10 py-[17px] font-display text-[22px] leading-none text-navy"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href={ctaHref}
            onClick={close}
            className="mt-[22px] bg-navy py-[17px] text-center text-[13px] font-bold uppercase tracking-[0.14em] text-sand transition-colors hover:bg-gold"
          >
            {ctaLabel}
          </Link>
          <div className="mt-[18px] text-xs leading-relaxed text-slate-muted">
            {phone} · {email}
          </div>
        </nav>
      </Collapsible.Panel>
    </Collapsible.Root>
  )
}
