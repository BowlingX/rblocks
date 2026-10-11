'use client'

import { useCallback } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { InsertTarget } from '../store.js'

import { canInsertAnyAt } from './insert-placement.js'
import { useReachableComponentTypes } from './use-reachable-component-types.js'

/** Whether any component reachable in the current document fits a target of `doc`. */
export function useCanInsertAt(
  doc: PageDocument<SchemaRegistry> | null | undefined,
) {
  const reachable = useReachableComponentTypes()
  return useCallback(
    (target: InsertTarget) =>
      doc != null && canInsertAnyAt(doc, target, reachable),
    [doc, reachable],
  )
}
