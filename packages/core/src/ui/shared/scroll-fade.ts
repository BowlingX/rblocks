import { cva } from 'cva'

import styles from './scroll-fade.module.css'

/**
 * Fades the content of a scroll container at the edges it can still scroll
 * towards, so a clipped edge reads as "there is more" rather than a hard cut.
 * Size and easing distance come from `--scroll-fade-size` and
 * `--scroll-fade-reveal`. The mask covers everything the container paints,
 * borders included, and is anchored to its box, so the container wants
 * `overscroll-behavior: none` to stay in step with a bounce.
 */
export const scrollFade = cva({
  base: styles['scrollFade'],
  variants: {
    blockStart: { true: styles['blockStart'] },
    blockEnd: { true: styles['blockEnd'] },
    inlineStart: { true: styles['inlineStart'] },
    inlineEnd: { true: styles['inlineEnd'] },
  },
})
