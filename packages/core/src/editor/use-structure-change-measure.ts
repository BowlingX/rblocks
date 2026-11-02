'use client'

import { useEffect } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import { scheduleAfterDomUpdate } from '#utils/schedule-after-dom-update.js'

/** Runs `measure` once the DOM caught up with a change to `doc`'s node tree; a burst of changes runs it once. */
export function useStructureChangeMeasure(
  doc: PageDocument<SchemaRegistry> | null | undefined,
  measure: () => void,
) {
  useEffect(() => {
    if (!doc) return
    let cancelScheduled: (() => void) | null = null
    const handleStructureChange = () => {
      cancelScheduled?.()
      cancelScheduled = scheduleAfterDomUpdate(measure)
    }
    doc.tree.observe(handleStructureChange)
    return () => {
      doc.tree.unobserve(handleStructureChange)
      cancelScheduled?.()
    }
  }, [doc, measure])
}
