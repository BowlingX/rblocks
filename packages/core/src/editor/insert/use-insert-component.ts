'use client'

import { useCallback } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { InsertTarget } from '../store.js'

import { useSelectNodeAfterUpdate } from '../node-keys/use-node-selection.js'
import { insertComponent } from './insert-placement.js'

/** Inserts a component as its own undo step and selects it. */
export function useInsertComponent() {
  const selectInserted = useSelectNodeAfterUpdate()
  return useCallback(
    (doc: PageDocument<SchemaRegistry>, type: string, target: InsertTarget) => {
      doc.undoManager.stopCapturing()
      selectInserted(insertComponent(doc, type, target))
    },
    [selectInserted],
  )
}
