'use client'

import { useCallback } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'
import type { NodeTarget } from '#cms/document.js'

import { canInsertAnyAt } from './insert-placement.js'
import { useReachableComponentTypes } from './use-reachable-component-types.js'

/** Whether any component reachable in the current document fits a target of `doc`. */
export function useCanInsertAt(
  doc: PageDocument<SchemaRegistry> | null | undefined,
) {
  const reachable = useReachableComponentTypes()
  return useCallback(
    (target: NodeTarget) =>
      doc != null && canInsertAnyAt(doc, target, reachable),
    [doc, reachable],
  )
}
