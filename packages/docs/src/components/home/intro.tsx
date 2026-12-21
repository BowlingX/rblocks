import { LogoLockup } from '@rblocks/core/ui/layout/logo'

import styles from './intro.module.css'

export const tagline =
  'A self-hosted CMS where editors build pages together using your React components.'

/** The logo and tagline, shown on the empty canvas before the first component is added. */
export function Intro() {
  return (
    <div className={styles['root']}>
      <h1 className={styles['logo']}>
        <LogoLockup height={56} title="rblocks" />
      </h1>
      <p className={styles['tagline']}>{tagline}</p>
    </div>
  )
}
