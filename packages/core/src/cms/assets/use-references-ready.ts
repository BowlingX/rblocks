'use client'

import { use, useEffect, useState } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms/document.js'

import { AssetRecordsContext } from './asset-records-context.js'

type AnyPageDocument = PageDocument<SchemaRegistry>

const loads = new WeakMap<AnyPageDocument, Promise<void>>()

/** True once the records of the assets `doc` references are loaded, or after `timeoutMs`. */
export function useReferencesReady(
  doc: AnyPageDocument | null,
  timeoutMs?: number,
) {
  const records = use(AssetRecordsContext)
  const [settled, setSettled] = useState<AnyPageDocument | null>(null)

  useEffect(() => {
    if (!doc) return
    let active = true
    const settle = () => {
      if (active) setSettled(doc)
    }
    let pending = loads.get(doc)
    if (!pending) {
      pending = records.load(doc.references.ids('asset'))
      loads.set(doc, pending)
    }
    pending.then(settle)
    const timer =
      timeoutMs === undefined ? undefined : setTimeout(settle, timeoutMs)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [doc, records, timeoutMs])

  if (!doc) return false
  return (
    settled === doc ||
    doc.references.ids('asset').every((id) => records.read(id) !== undefined)
  )
}
