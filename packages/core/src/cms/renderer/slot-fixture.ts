import { type ReactNode, createElement } from 'react'

import type { SlotContent } from '#schema'

const slotContainerStyle = { display: 'contents' } as const

export function slotFixture<K extends string>(
  name: K,
  children: readonly ReactNode[] = [],
  count: number = children.length,
): SlotContent<K> {
  return createElement(
    'div',
    {
      'data-slot': name,
      'data-slot-count': count,
      style: slotContainerStyle,
    },
    ...children.map((child, index) =>
      createElement('div', { key: index }, child),
    ),
  ) as unknown as SlotContent<K>
}
