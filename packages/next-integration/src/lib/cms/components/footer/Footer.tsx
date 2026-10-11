import type { FooterProps } from '@/lib/cms/schemas/footer.schema'

import { FooterBottomBar } from './FooterBottomBar'
import { FooterBrand } from './FooterBrand'
import { FooterLinkColumn } from './FooterLinkColumn'

const NO_COLUMNS: FooterProps['columns'] = []
const NO_SOCIAL_LINKS: FooterProps['socialLinks'] = []

export function Footer({
  brand,
  contact,
  columns = NO_COLUMNS,
  copyright,
  socialLinks = NO_SOCIAL_LINKS,
  paymentMethods,
}: FooterProps) {
  return (
    <div className="bg-navy-deep">
      <div className="mx-auto flex max-w-[1280px] flex-wrap gap-x-14 gap-y-12 px-8 pt-[clamp(56px,7vw,88px)]">
        <FooterBrand brand={brand} contact={contact} />
        {columns.map((column) => (
          <FooterLinkColumn
            key={column.__id}
            title={column.title}
            links={column.links}
          />
        ))}
      </div>
      <div className="mx-auto max-w-[1280px] px-8">
        <FooterBottomBar
          copyright={copyright}
          socialLinks={socialLinks}
          paymentMethods={paymentMethods}
        />
      </div>
    </div>
  )
}
