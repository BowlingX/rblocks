'use client'

import { useEffect, useRef, useState } from 'react'

import { isEqual } from 'es-toolkit'

import { editingTargetKey } from '#sync/editing-awareness.js'

import {
  MAX_REMOTE_EDITING_TARGETS,
  type RemoteEditingTarget,
} from './remote-editing.js'

export const MIN_VISIBLE_MS = 3000

export interface HeldEditingTarget extends RemoteEditingTarget {
  key: string
}

interface HeldEntry {
  target: RemoteEditingTarget
  appearedAt: number
  deadline: number | null
}

function evictLingering(entries: Map<string, HeldEntry>) {
  if (entries.size <= MAX_REMOTE_EDITING_TARGETS) return
  const lingering = [...entries]
    .filter(([, entry]) => entry.deadline !== null)
    .toSorted(([, a], [, b]) => a.deadline! - b.deadline!)
  for (const [key] of lingering) {
    if (entries.size <= MAX_REMOTE_EDITING_TARGETS) return
    entries.delete(key)
  }
}

/** Takes over the current targets and starts the countdown of those that left. */
function mergeTargets(
  entries: Map<string, HeldEntry>,
  targets: RemoteEditingTarget[],
) {
  const incoming = new Map(
    targets.map((target) => [editingTargetKey(target), target]),
  )
  for (const [key, target] of incoming) {
    const appearedAt = entries.get(key)?.appearedAt ?? Date.now()
    entries.set(key, { target, appearedAt, deadline: null })
  }
  for (const [key, entry] of entries) {
    if (incoming.has(key) || entry.deadline !== null) continue
    entry.deadline = Math.max(Date.now(), entry.appearedAt + MIN_VISIBLE_MS)
  }
  evictLingering(entries)
}

function removeExpired(entries: Map<string, HeldEntry>) {
  const now = Date.now()
  const expired = [...entries].filter(
    ([, { deadline }]) => deadline !== null && deadline <= now,
  )
  for (const [key] of expired) entries.delete(key)
  return expired.length > 0
}

const nextDeadline = (entries: Map<string, HeldEntry>) =>
  Math.min(
    ...Array.from(
      entries.values(),
      ({ deadline }) => deadline ?? Number.POSITIVE_INFINITY,
    ),
  )

export function useHeldEditingTargets(targets: RemoteEditingTarget[]) {
  const [held, setHeld] = useState<HeldEditingTarget[]>([])
  const entriesRef = useRef(new Map<string, HeldEntry>())
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const entries = entriesRef.current

    const emit = () => {
      const next: HeldEditingTarget[] = []
      for (const [key, entry] of entries) {
        next.push({ ...entry.target, key })
      }
      setHeld((prev) => (isEqual(prev, next) ? prev : next))
    }

    const clearTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = null
    }

    const scheduleSweep = () => {
      const nextAt = nextDeadline(entries)
      clearTimer()
      if (nextAt === Number.POSITIVE_INFINITY) return
      timerRef.current = setTimeout(sweep, Math.max(0, nextAt - Date.now()))
    }

    function sweep() {
      timerRef.current = null
      if (removeExpired(entries)) emit()
      scheduleSweep()
    }

    mergeTargets(entries, targets)
    scheduleSweep()
    emit()
  }, [targets])

  useEffect(() => {
    const entries = entriesRef.current
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = null
      entries.clear()
    }
  }, [])

  return held
}
