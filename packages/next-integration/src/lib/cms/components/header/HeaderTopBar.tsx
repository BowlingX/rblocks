import { linkHref } from '@rblocks/core/fields'
import Link from 'next/link'

import type { HeaderProps } from '../../schemas/header.schema'

export function HeaderTopBar({ topBar }: { topBar: HeaderProps['topBar'] }) {
  const bookingHref = linkHref(topBar.bookingLink) ?? '#'

  return (
    <div className="hidden bg-navy-deep lg:block">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-8 py-2 text-xs tracking-[0.06em] text-sand/70">
        <div className="flex gap-7">
          <span>{topBar.phone}</span>
          <span>{topBar.email}</span>
        </div>
        <div className="flex items-center gap-7">
          <Link href={bookingHref} className="text-sand/70 hover:text-gold">
            {topBar.bookingLabel}
          </Link>
          <span className="tracking-[0.14em] text-gold">{topBar.language}</span>
        </div>
      </div>
    </div>
  )
}
