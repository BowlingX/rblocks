import { LogoLockup } from '@rblocks/core/ui/layout/logo'
import { ArrowDown, ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { tagline } from '@/lib/metadata'
import { githubUrl } from '@/lib/site'

import styles from './intro.module.css'
import { storySteps } from './story-steps'

/** The logo, the tagline, the primary links and the way to the first step, shown on the empty canvas before the first component is added. Its sizes follow `--intro-size`. */
export function Intro() {
  return (
    <div className={styles['root']}>
      <h1 className={styles['logo']}>
        <LogoLockup title="reactive blocks" />
      </h1>
      <p className={styles['tagline']}>{tagline}</p>
      <div className={styles['introActions']}>
        <div className={styles['actions']}>
          <Link href="/demo" className={styles['primary']}>
            Try the live demo
          </Link>
          <Link href="/docs/quick-start" className={styles['secondary']}>
            Quick start
          </Link>
          <a
            href={githubUrl}
            target="_blank"
            rel="noreferrer"
            className={styles['github']}
          >
            GitHub
            <ArrowRight />
          </a>
        </div>
        <p className={styles['meta']}>Open source (MPL-2.0)</p>
      </div>
      <a href={`#${storySteps[0].id}`} className={styles['hint']}>
        Scroll down
        <ArrowDown />
      </a>
    </div>
  )
}
