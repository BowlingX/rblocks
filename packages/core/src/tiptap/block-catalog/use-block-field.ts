'use client'

import { useMemo } from 'react'

import type { BlockField } from '#tiptap/blocks'

/** What a component's field takes, the same object while nothing of it changes. */
export function useBlockField({
  singleBlock,
  features,
  assets,
  tables,
}: BlockField): BlockField {
  return useMemo(
    () => ({ singleBlock, features, assets, tables }),
    [singleBlock, features, assets, tables],
  )
}
