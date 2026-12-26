import { LogoLockup } from '@rblocks/core/ui/layout/logo'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { subline, tagline } from '@/lib/metadata'

import styles from './intro.module.css'

/** The logo, the tagline and the ways in, shown on the empty canvas before the first component is added. Its sizes follow `--intro-size`. */
export function Intro() {
  return (
    <div className={styles['root']}>
      <div className={styles['logo']}>
        <LogoLockup title="reactive blocks" />
      </div>
      <h1 className={styles['tagline']}>{tagline}</h1>
      <p className={styles['subline']}>{subline}</p>
      <div className={styles['actions']}>
        <Link href="/demo" className={styles['primary']}>
          Live demo
        </Link>
        <Link href="/docs/quick-start" className={styles['secondary']}>
          Quick start
          <ArrowRight />
        </Link>
      </div>
    </div>
  )
}
