'use client'

import { type CSSProperties, useMemo } from 'react'

import { useBridge } from '#bridge'

/** The edges native's chrome covers, as the CSS variables an editor page pads by. */
export function useInsetStyle() {
  const { insets } = useBridge().configure
  return useMemo(() => {
    const { top, right, bottom, left } = insets
    return {
      '--inset-top': `${top}px`,
      '--inset-right': `${right}px`,
      '--inset-bottom': `${bottom}px`,
      '--inset-left': `${left}px`,
    } as CSSProperties
  }, [insets])
}
