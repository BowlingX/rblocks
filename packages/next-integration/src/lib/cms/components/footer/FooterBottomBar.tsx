import type { ReactNode } from 'react'

import type { FooterProps } from '@/lib/cms/schemas/footer.schema'

interface FooterBottomBarProps {
  copyright: ReactNode
  socialLinks: FooterProps['socialLinks']
  paymentMethods: ReactNode
}

export function FooterBottomBar({
  copyright,
  socialLinks,
  paymentMethods,
}: FooterBottomBarProps) {
  return (
    <div className="mt-14 flex flex-wrap items-center justify-between gap-x-7 gap-y-3.5 border-t border-sand/15 pt-[26px] pb-[34px]">
      <span className="text-[12.5px] leading-normal font-medium text-sand/50">
        {copyright}
      </span>
      <div className="flex gap-6">
        {socialLinks.map((item) => (
          <a
            key={item.__id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs leading-none font-semibold tracking-[0.12em] text-sand/60 hover:text-gold"
          >
            {item.label}
          </a>
        ))}
      </div>
      <span className="text-[12.5px] leading-normal font-medium text-sand/50">
        {paymentMethods}
      </span>
    </div>
  )
}
