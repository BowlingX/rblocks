'use client'

import {
  type TransitionEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { compareStrings } from '#utils/compare-strings.js'

export const EXIT_FADE_MS = 300
export const EXIT_GRACE_MS = 100

export interface ExitTransitionEntry<T> {
  key: string
  item: T
  phase: 'active' | 'exiting'
}

export interface ExitTransitionOptions<T> {
  keyOf: (item: T) => string
  exitMs?: number
  enabled?: boolean
}

interface ExitingEntry<T> {
  item: T
}

interface TransitionState<T> {
  items: readonly T[]
  enabled: boolean
  exiting: ReadonlyMap<string, ExitingEntry<T>>
}

const NO_EXITING: ReadonlyMap<string, never> = new Map<string, never>()

function reconcileExiting<T>(
  state: TransitionState<T>,
  items: readonly T[],
  keyOf: (item: T) => string,
): ReadonlyMap<string, ExitingEntry<T>> {
  const active = new Set(items.map((item) => keyOf(item)))
  const exiting = new Map<string, ExitingEntry<T>>()
  let changed = false
  for (const [key, entry] of state.exiting) {
    if (active.has(key)) changed = true
    else exiting.set(key, entry)
  }
  if (state.enabled) {
    for (const item of state.items) {
      const key = keyOf(item)
      if (active.has(key) || exiting.has(key)) continue
      exiting.set(key, { item })
      changed = true
    }
  }
  if (!changed) return state.exiting
  return exiting.size === 0 ? NO_EXITING : exiting
}

function withoutKey<T>(
  prev: TransitionState<T>,
  key: string,
): TransitionState<T> {
  if (!prev.exiting.has(key)) return prev
  const next = new Map(prev.exiting)
  next.delete(key)
  return { ...prev, exiting: next.size === 0 ? NO_EXITING : next }
}

function withoutEntries<T>(
  prev: TransitionState<T>,
  expired: ReadonlySet<ExitingEntry<T>>,
): TransitionState<T> {
  const kept = new Map(
    [...prev.exiting].filter(([, entry]) => !expired.has(entry)),
  )
  if (kept.size === prev.exiting.size) return prev
  return { ...prev, exiting: kept.size === 0 ? NO_EXITING : kept }
}

function toEntries<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  exiting: ReadonlyMap<string, ExitingEntry<T>>,
) {
  const entries: ExitTransitionEntry<T>[] = []
  for (const item of items) {
    entries.push({ key: keyOf(item), item, phase: 'active' })
  }
  for (const [key, entry] of exiting) {
    entries.push({ key, item: entry.item, phase: 'exiting' })
  }
  return entries.toSorted((a, b) => compareStrings(a.key, b.key))
}

export function useExitTransition<T>(
  items: readonly T[],
  { keyOf, exitMs = EXIT_FADE_MS, enabled = true }: ExitTransitionOptions<T>,
) {
  const [state, setState] = useState<TransitionState<T>>({
    items,
    enabled,
    exiting: NO_EXITING,
  })

  let exiting = state.exiting
  if (state.items !== items || state.enabled !== enabled) {
    exiting = enabled ? reconcileExiting(state, items, keyOf) : NO_EXITING
    setState({ items, enabled, exiting })
  }

  const settleExit = useCallback((key: string) => {
    setState((prev) => withoutKey(prev, key))
  }, [])

  const deadlines = useRef(new WeakMap<ExitingEntry<T>, number>())
  useEffect(() => {
    if (exiting.size === 0) return
    const now = Date.now()
    let nextAt = Number.POSITIVE_INFINITY
    for (const entry of exiting.values()) {
      let deadline = deadlines.current.get(entry)
      if (deadline === undefined) {
        deadline = now + exitMs + EXIT_GRACE_MS
        deadlines.current.set(entry, deadline)
      }
      nextAt = Math.min(nextAt, deadline)
    }
    const timer = setTimeout(() => {
      const expired = new Set(
        [...exiting.values()].filter(
          (entry) => (deadlines.current.get(entry) ?? 0) <= nextAt,
        ),
      )
      setState((prev) => withoutEntries(prev, expired))
    }, nextAt - now)
    return () => clearTimeout(timer)
  }, [exiting, exitMs])

  const entries = useMemo(
    () => toEntries(items, keyOf, exiting),
    [items, keyOf, exiting],
  )
  return { entries, settleExit }
}

export function useSettleOnTransitionEnd(
  key: string,
  settleExit: (key: string) => void,
) {
  return useCallback(
    (event: TransitionEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return
      if (event.propertyName !== 'opacity') return
      settleExit(key)
    },
    [key, settleExit],
  )
}
