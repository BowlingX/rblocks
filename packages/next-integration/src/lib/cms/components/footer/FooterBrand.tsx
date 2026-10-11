import type { FooterProps } from '@/lib/cms/schemas/footer.schema'

interface FooterBrandProps {
  brand: FooterProps['brand']
  contact: FooterProps['contact']
}

export function FooterBrand({ brand, contact }: FooterBrandProps) {
  return (
    <div className="min-w-[280px] flex-[2_1_300px]">
      <div className="flex flex-col gap-1">
        <span className="font-display text-[28px] leading-none tracking-[0.24em] text-sand">
          {brand.name}
        </span>
        <span className="text-[8px] font-bold tracking-[0.4em] text-gold">
          {brand.eyebrow}
        </span>
      </div>
      {brand.description}
      <div className="mt-6 flex flex-col gap-2">
        <a
          href={`tel:${contact.phone.replaceAll(/\s/gu, '')}`}
          className="font-display text-[19px] leading-none text-sand hover:text-gold"
        >
          {contact.phone}
        </a>
        <a
          href={`mailto:${contact.email}`}
          className="text-[13px] leading-none font-medium text-sand/60 hover:text-gold"
        >
          {contact.email}
        </a>
        <span className="text-[13px] leading-relaxed font-medium text-sand/60">
          {contact.address}
        </span>
      </div>
    </div>
  )
}
