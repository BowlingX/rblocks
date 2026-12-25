import { LogoLockup } from '@rblocks/core/ui/layout/logo'

import { tagline } from '@/lib/metadata'

import styles from './intro.module.css'

/** The logo and tagline, shown on the empty canvas before the first component is added. */
export function Intro() {
  return (
    <div className={styles['root']}>
      <h1 className={styles['logo']}>
        <LogoLockup height={104} title="reactive blocks" />
      </h1>
      <p className={styles['tagline']}>{tagline}</p>
    </div>
  )
}
