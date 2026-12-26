import { LogoLockup } from '@rblocks/core/ui/layout/logo'
import { ArrowDown } from 'lucide-react'

import { tagline } from '@/lib/metadata'

import styles from './intro.module.css'
import { storySteps } from './story-steps'

/** The logo, the tagline and the way to the first step, shown on the empty canvas before the first component is added. Its sizes follow `--intro-size`. */
export function Intro() {
  return (
    <div className={styles['root']}>
      <h1 className={styles['logo']}>
        <LogoLockup title="reactive blocks" />
      </h1>
      <p className={styles['tagline']}>{tagline}</p>
      <a href={`#${storySteps[0].id}`} className={styles['hint']}>
        Scroll down
        <ArrowDown />
      </a>
    </div>
  )
}
