'use client'

import { useEffect, useRef, useState } from 'react'

import { editingTargetKey } from '#sync/editing-awareness.js'

import type { RemoteEditingTarget } from './remote-editing.js'

import { EXIT_MS } from './remote-editing-indicator.js'

export const MIN_VISIBLE_MS = 3000

export interface HeldEditingTarget extends RemoteEditingTarget {
  key: string
  phase: 'active' | 'exiting'
}

interface HeldEntry {
  target: RemoteEditingTarget
  appearedAt: number
  phase: 'active' | 'exiting'
  deadline: number | null
}

export function useHeldEditingTargets(
  targets: RemoteEditingTarget[],
  docKey: string,
): HeldEditingTarget[] {
  const [held, setHeld] = useState<HeldEditingTarget[]>([])
  const entriesRef = useRef(new Map<string, HeldEntry>())
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const docKeyRef = useRef(docKey)

  useEffect(() => {
    const entries = entriesRef.current

    const emit = () => {
      const next: HeldEditingTarget[] = []
      for (const [key, entry] of entries) {
        next.push({ ...entry.target, key, phase: entry.phase })
      }
      setHeld(next)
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
        if (entry.phase === 'active') {
          entry.phase = 'exiting'
          entry.deadline = now + EXIT_MS
        } else {
          entries.delete(key)
        }
        changed = true
      }
      if (changed) emit()
      scheduleSweep()
    }

    if (docKeyRef.current !== docKey) {
      docKeyRef.current = docKey
      entries.clear()
    }

    const incoming = new Map(
      targets.map((target) => [editingTargetKey(target), target]),
    )
    for (const [key, target] of incoming) {
      const entry = entries.get(key)
      if (entry) {
        entry.phase = 'active'
        entry.deadline = null
        entry.target = target
      } else {
        entries.set(key, {
          target,
          appearedAt: Date.now(),
          phase: 'active',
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

    scheduleSweep()
    emit()
  }, [targets, docKey])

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
