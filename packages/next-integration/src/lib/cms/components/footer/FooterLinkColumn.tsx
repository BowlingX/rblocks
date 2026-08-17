import Link from 'next/link'

import { linkHref } from '@/lib/cms/routing'

import type { FooterProps } from '../../schemas/footer.schema'

const NO_LINKS: FooterProps['columns'][number]['links'] = []

export function FooterLinkColumn({
  title,
  links = NO_LINKS,
}: FooterProps['columns'][number]) {
  return (
    <div className="flex-[1_1_150px]">
      <div className="mb-5 text-[11px] font-bold leading-none tracking-[0.24em] text-gold">
        {title}
      </div>
      <div className="flex flex-col gap-[13px]">
        {links.map((item) => (
          <Link
            key={item.__id}
            href={linkHref(item.link) ?? '#'}
            className="text-sm font-medium leading-[1.3] text-sand/80 hover:text-gold"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  )
}
