import { cx } from 'cva'

import type { HeroProps } from '../../schemas/hero.schema'

import { AssetImage } from '../AssetImage'
import styles from './hero.module.css'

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
    </>
  )
}
