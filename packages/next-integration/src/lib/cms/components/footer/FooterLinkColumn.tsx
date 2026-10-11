import Link from 'next/link'

import type { FooterProps } from '@/lib/cms/schemas/footer.schema'

import { hrefOf } from '@/lib/cms/routing'

const NO_LINKS: FooterProps['columns'][number]['links'] = []

export function FooterLinkColumn({
  title,
  links = NO_LINKS,
}: FooterProps['columns'][number]) {
  return (
    <div className="flex-[1_1_150px]">
      <div className="mb-5 text-[11px] leading-none font-bold tracking-[0.24em] text-gold">
        {title}
      </div>
      <div className="flex flex-col gap-[13px]">
        {links.map((item) => (
          <Link
            key={item.__id}
            href={hrefOf(item.link)}
            className="text-sm leading-[1.3] font-medium text-sand/80 hover:text-gold"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  )
}
