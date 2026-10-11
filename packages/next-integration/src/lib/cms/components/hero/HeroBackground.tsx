import { cx } from 'cva'

import type { HeroProps } from '@/lib/cms/schemas/hero.schema'

import { AssetImage } from '../AssetImage'
import styles from './hero.module.css'

function HeroCredit({ image }: { image: HeroProps['image'] }) {
  const caption = image?.data?.caption
  if (!caption) return null
  return (
    <p className="absolute right-4 bottom-3 z-10 text-xs text-sand/70">
      {caption}
    </p>
  )
}

export function HeroBackground({ image }: { image: HeroProps['image'] }) {
  const delivery = image?.data

  return (
    <>
      {delivery?.src ? (
        <div className="absolute inset-0">
          <AssetImage
            fill
            delivery={delivery}
            sizes="100vw"
            className={cx('object-cover', styles['kenburns'])}
          />
        </div>
      ) : null}
      <div className={cx('absolute inset-0', styles['overlay'])} />
      <HeroCredit image={image} />
    </>
  )
}
