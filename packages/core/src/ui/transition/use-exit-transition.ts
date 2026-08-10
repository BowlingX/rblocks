'use client'

import {
  type TransitionEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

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
  deadline: number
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
  deadline: number,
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
      exiting.set(key, { item, deadline })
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

function withoutExpired<T>(prev: TransitionState<T>): TransitionState<T> {
  const now = Date.now()
  const kept = new Map(
    [...prev.exiting].filter(([, entry]) => entry.deadline > now),
  )
  if (kept.size === prev.exiting.size) return prev
  return { ...prev, exiting: kept.size === 0 ? NO_EXITING : kept }
}

function earliestDeadline<T>(exiting: ReadonlyMap<string, ExitingEntry<T>>) {
  let nextAt = Number.POSITIVE_INFINITY
  for (const entry of exiting.values()) {
    if (entry.deadline < nextAt) nextAt = entry.deadline
  }
  return nextAt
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
  return entries.toSorted((a, b) =>
    a.key < b.key ? -1 : a.key > b.key ? 1 : 0,
  )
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
    exiting = enabled
      ? reconcileExiting(
          state,
          items,
          keyOf,
          Date.now() + exitMs + EXIT_GRACE_MS,
        )
      : NO_EXITING
    setState({ items, enabled, exiting })
  }

  const settleExit = useCallback((key: string) => {
    setState((prev) => withoutKey(prev, key))
  }, [])

  const nextAt = earliestDeadline(exiting)
  useEffect(() => {
    if (nextAt === Number.POSITIVE_INFINITY) return
    const timer = setTimeout(
      () => setState(withoutExpired),
      Math.max(0, nextAt - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [nextAt])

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
