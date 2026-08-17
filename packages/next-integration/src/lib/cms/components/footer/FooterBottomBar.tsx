import type { ReactNode } from 'react'

import type { FooterProps } from '../../schemas/footer.schema'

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
    <div className="mt-14 flex flex-wrap items-center justify-between gap-x-7 gap-y-3.5 border-t border-sand/15 pb-[34px] pt-[26px]">
      <span className="text-[12.5px] font-medium leading-normal text-sand/50">
        {copyright}
      </span>
      <div className="flex gap-6">
        {socialLinks.map((item) => (
          <a
            key={item.__id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold leading-none tracking-[0.12em] text-sand/60 hover:text-gold"
          >
            {item.label}
          </a>
        ))}
      </div>
      <span className="text-[12.5px] font-medium leading-normal text-sand/50">
        {paymentMethods}
      </span>
    </div>
  )
}
