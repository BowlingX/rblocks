import { type CSSProperties, useMemo } from 'react'

import type { StackProps } from '../schemas/stack.schema'

export function Stack({ gap, direction, slots }: StackProps) {
  const style = useMemo<CSSProperties>(
    () => ({
      display: 'flex',
      flexDirection: direction === 'horizontal' ? 'row' : 'column',
      gap,
    }),
    [direction, gap],
  )
  return <div style={style}>{slots.children}</div>
}
