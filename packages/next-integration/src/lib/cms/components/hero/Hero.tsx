import { cx } from 'cva'

import type { HeroProps } from '@/lib/cms/schemas/hero.schema'

import { hrefOf } from '@/lib/cms/routing'

import { Eyebrow } from '../Eyebrow'
import styles from './hero.module.css'
import { HeroActions } from './HeroActions'
import { HeroBackground } from './HeroBackground'

export function Hero({
  image,
  eyebrow,
  title,
  subtitle,
  priceLabel,
  price,
  priceUnit,
  primaryCtaLabel,
  primaryCtaLink,
  secondaryCtaLabel,
  secondaryCtaLink,
}: HeroProps) {
  return (
    <section
      data-hero-slide
      className={cx(
        'relative h-[clamp(560px,84vh,860px)] overflow-hidden',
        styles['section'],
      )}
    >
      <HeroBackground image={image} />

      <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-8 pb-24">
        <Eyebrow labelClassName="uppercase">{eyebrow}</Eyebrow>

        <div className="mt-4">{title}</div>

        <div className="mt-3 max-w-[54ch]">{subtitle}</div>

        <HeroActions
          priceLabel={priceLabel}
          price={price}
          priceUnit={priceUnit}
          primaryLabel={primaryCtaLabel}
          primaryHref={hrefOf(primaryCtaLink)}
          secondaryLabel={secondaryCtaLabel}
          secondaryHref={hrefOf(secondaryCtaLink)}
        />
      </div>
    </section>
  )
}
