'use client'

import { useCallback, useMemo } from 'react'

import {
  type BlockItem,
  type BlockItemGroup,
  blockSections,
} from './block-items.js'
import { useHighlight } from './use-highlight.js'

export const blockOptionId = (listboxId: string, index: number) =>
  `${listboxId}-${index}`

/** The blocks `query` finds, one of them highlighted: the first again when `session` changes. */
export function useBlockOptions(
  groups: readonly BlockItemGroup[],
  query: string | null,
  session: string,
) {
  const sections = useMemo(() => blockSections(groups, query), [groups, query])
  const items = useMemo(
    () => sections.flatMap((section) => section.items),
    [sections],
  )
  const { activeIndex, highlightAt, highlightBy } = useHighlight(
    items.length,
    session,
  )
  /** False for a key that neither moves the highlight nor picks. */
  const handleKey = useCallback(
    (key: string, onPick: (item: BlockItem) => void) => {
      const item = items[activeIndex]
      if (!item) return false
      if (key === 'ArrowDown') highlightBy(1)
      else if (key === 'ArrowUp') highlightBy(-1)
      else if (key === 'Enter') onPick(item)
      else return false
      return true
    },
    [items, activeIndex, highlightBy],
  )
  return {
    sections,
    count: items.length,
    activeIndex,
    highlightAt,
    handleKey,
  }
}
