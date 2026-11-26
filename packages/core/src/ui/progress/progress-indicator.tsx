'use client'

import { type ComponentProps, useLayoutEffect, useMemo, useRef } from 'react'

import { Progress as BaseProgress } from '@base-ui/react/progress'
import { cx } from 'cva'

import { transitionTiming } from '#ui/shared/transition-timing.js'
import { mergeRefs } from '#utils/merge-refs.js'
import { prefersReducedMotion } from '#utils/reduced-motion.js'

import styles from './styles.module.css'

const SWEEP_FROM = -1
const SWEEP_TO = 3.5

function sweep(element: HTMLElement) {
  return element.animate(
    { translate: [`${SWEEP_FROM * 100}% 0`, `${SWEEP_TO * 100}% 0`] },
    { duration: 1400, iterations: Infinity, easing: 'ease-in-out' },
  )
}

function settle(element: HTMLElement, sweeping: Animation) {
  const progress = sweeping.effect?.getComputedTiming().progress ?? 0
  sweeping.cancel()
  if (prefersReducedMotion()) return
  const widths = SWEEP_FROM + (SWEEP_TO - SWEEP_FROM) * progress
  element.animate(
    [
      {
        offset: 0,
        translate: `calc(var(--progress-sweep-size) * ${widths}) 0`,
        width: 'var(--progress-sweep-size)',
      },
    ],
    transitionTiming(element, 'translate'),
  )
}

function useSweep() {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    let sweeping: Animation | null = null
    const sync = () => {
      const indeterminate = Object.hasOwn(element.dataset, 'indeterminate')
      if (indeterminate === Boolean(sweeping)) return
      if (sweeping) settle(element, sweeping)
      sweeping = indeterminate ? sweep(element) : null
    }
    sync()
    const attributes = new MutationObserver(sync)
    attributes.observe(element, { attributeFilter: ['data-indeterminate'] })
    return () => {
      attributes.disconnect()
      sweeping?.cancel()
    }
  }, [])

  return ref
}

/** The filled part of the track. Without a value it sweeps; once a value arrives, the sweeping bar slides to the start and becomes that value. */
export function Indicator({
  className,
  ref,
  ...rest
}: ComponentProps<typeof BaseProgress.Indicator>) {
  const sweepRef = useSweep()
  const mergedRef = useMemo(() => mergeRefs(sweepRef, ref), [sweepRef, ref])
  return (
    <BaseProgress.Indicator
      ref={mergedRef}
      className={cx(styles['indicator'], className)}
      {...rest}
    />
  )
}
