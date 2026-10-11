'use client'

import { type ReactNode, useCallback, useState } from 'react'

import { Collapsible } from '@base-ui/react/collapsible'
import { cx } from 'cva'
import Link from 'next/link'

import type { HeaderProps } from '@/lib/cms/schemas/header.schema'

import { hrefOf } from '@/lib/cms/routing'

interface HeaderMobileNavProps {
  navItems: HeaderProps['navItems']
  ctaHref: string
  ctaLabel: ReactNode
  phone: string
  email: string
}

const MENU_BARS = [
  ['transition-transform', 'translate-y-[7px] rotate-45'],
  ['transition-opacity', 'opacity-0'],
  ['transition-transform', 'translate-y-[-7px] -rotate-45'],
] as const

function MenuToggleIcon({ open }: { open: boolean }) {
  return MENU_BARS.map(([transition, openClassName]) => (
    <span
      key={openClassName}
      className={cx(
        `h-0.5 w-5 bg-navy ${transition} duration-200`,
        open && openClassName,
      )}
    />
  ))
}

function MobileNavLinks({
  navItems,
  ctaHref,
  ctaLabel,
  phone,
  email,
  onNavigate,
}: HeaderMobileNavProps & { onNavigate: () => void }) {
  return (
    <nav className="flex flex-col px-6 pt-2 pb-8">
      {navItems.map((item) => (
        <Link
          key={item.__id}
          href={hrefOf(item.link)}
          onClick={onNavigate}
          className="border-b border-navy/10 py-[17px] font-display text-[22px] leading-none text-navy"
        >
          {item.label}
        </Link>
      ))}
      <Link
        href={ctaHref}
        onClick={onNavigate}
        className="mt-[22px] bg-navy py-[17px] text-center text-[13px] font-bold tracking-[0.14em] text-sand uppercase transition-colors hover:bg-gold"
      >
        {ctaLabel}
      </Link>
      <div className="mt-[18px] text-xs leading-relaxed text-slate-muted">
        {phone} · {email}
      </div>
    </nav>
  )
}

export function HeaderMobileNav(props: HeaderMobileNavProps) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} className="lg:hidden">
      <Collapsible.Trigger
        aria-label="Menu"
        className="flex size-[46px] flex-col items-center justify-center gap-[5px] border border-navy/20"
      >
        <MenuToggleIcon open={open} />
      </Collapsible.Trigger>

      <Collapsible.Panel className="absolute inset-x-0 top-full h-(--collapsible-panel-height) overflow-hidden border-t border-navy/10 bg-sand transition-[height] duration-300 ease-out data-[ending-style]:h-0 data-[starting-style]:h-0">
        <MobileNavLinks {...props} onNavigate={close} />
      </Collapsible.Panel>
    </Collapsible.Root>
  )
}
