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
      let nextAt = Number.POSITIVE_INFINITY
      for (const entry of entries.values()) {
        if (entry.deadline !== null && entry.deadline < nextAt) {
          nextAt = entry.deadline
        }
      }
      clearTimer()
      if (nextAt === Number.POSITIVE_INFINITY) return
      timerRef.current = setTimeout(sweep, Math.max(0, nextAt - Date.now()))
    }

    function sweep() {
      timerRef.current = null
      const now = Date.now()
      let changed = false
      for (const [key, entry] of entries) {
        if (entry.deadline === null || entry.deadline > now) continue
        entries.delete(key)
        changed = true
      }
      if (changed) emit()
      scheduleSweep()
    }

    const incoming = new Map(
      targets.map((target) => [editingTargetKey(target), target]),
    )
    for (const [key, target] of incoming) {
      const entry = entries.get(key)
      if (entry) {
        entry.deadline = null
        entry.target = target
      } else {
        entries.set(key, {
          target,
          appearedAt: Date.now(),
          deadline: null,
        })
      }
    }
    for (const entry of entries.values()) {
      if (
        incoming.has(editingTargetKey(entry.target)) ||
        entry.deadline !== null
      )
        continue
      entry.deadline = Math.max(Date.now(), entry.appearedAt + MIN_VISIBLE_MS)
    }
    evictLingering(entries)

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
