'use client'

import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import type { VirtualItem, Virtualizer } from '@tanstack/react-virtual'

import { clamp, noop } from 'es-toolkit'

import {
  type ComponentListSection,
  sectionRowCount,
} from './component-list-rows.js'

type ListVirtualizer = Virtualizer<HTMLDivElement, Element>

interface SectionMotion {
  category: string
  closing: boolean
  anchor: number
  scrollTop: number
}

/**
 * A category toggle as the list renders it. Closing below its stuck header, a
 * section holds its items `anchor` pixels up while the list rests at `scrollTop`.
 */
export type ListMotion = SectionMotion & { moving: ComponentListSection }

export type SectionMotionRole = 'resize' | 'shift'

const SHIFT_PROPERTY = '--section-shift'
const ANCHOR_PROPERTY = '--section-anchor'

export function sectionLayout(
  measurements: readonly VirtualItem[],
  section: ComponentListSection,
) {
  const header = measurements[section.headerRow]
  const last = measurements[section.headerRow + sectionRowCount(section) - 1]
  if (!header || !last) return null
  return { start: header.start, itemsStart: header.end, end: last.end }
}

function itemsExtent(
  measurements: readonly VirtualItem[],
  section: ComponentListSection,
) {
  const layout = sectionLayout(measurements, section)
  return layout ? layout.end - layout.itemsStart : 0
}

/** The offset a click sees; the virtualizer's follows on the next scroll event. */
function currentScrollTop(virtualizer: ListVirtualizer) {
  return virtualizer.scrollElement?.scrollTop ?? virtualizer.scrollOffset ?? 0
}

/** Until the scroll event of an anchored motion arrives, the virtualizer's offset is still the one before it. */
function viewportEnd(
  virtualizer: ListVirtualizer,
  { anchor, scrollTop }: ListMotion,
) {
  const offset = virtualizer.scrollOffset ?? 0
  const top = anchor > 0 ? Math.min(offset, scrollTop) : offset
  return top + (virtualizer.scrollRect?.height ?? 0)
}

export function sectionMotion(
  section: ComponentListSection,
  motion: ListMotion | null,
): { role?: SectionMotionRole; collapsed: boolean } {
  if (!motion || section.headerRow < motion.moving.headerRow) {
    return { collapsed: section.collapsed }
  }
  if (section !== motion.moving) {
    return { role: 'shift', collapsed: section.collapsed }
  }
  return { role: 'resize', collapsed: section.collapsed || motion.closing }
}

/** Reads by index: the measurements are a lazy view that `slice` and `filter` skip. */
function rowsStartingBefore(
  measurements: readonly VirtualItem[],
  from: number,
  until: number,
  to = measurements.length,
) {
  const rows: VirtualItem[] = []
  for (let index = from; index < to; index++) {
    const row = measurements[index]
    if (!row || row.start >= until) break
    rows.push(row)
  }
  return rows
}

function rowsSlidingIn(
  virtualizer: ListVirtualizer,
  rows: readonly VirtualItem[],
  motion: ListMotion,
) {
  const { moving, anchor } = motion
  const measurements = virtualizer.measurementsCache
  const end = viewportEnd(virtualizer, motion)
  const sectionEnd = moving.headerRow + sectionRowCount(moving)
  const next = (rows.at(-1)?.index ?? -1) + 1
  return [
    ...rowsStartingBefore(measurements, next, end + anchor, sectionEnd),
    ...rowsStartingBefore(
      measurements,
      Math.max(next, sectionEnd),
      end + itemsExtent(measurements, moving),
    ),
  ]
}

/** The virtual rows and those a motion slides into view; rows an anchored section holds above its clipped top stay unmounted. */
export function renderedRows(
  virtualizer: ListVirtualizer,
  motion: ListMotion | null,
) {
  const rows = virtualizer.getVirtualItems()
  if (!motion) return rows
  const shown = [...rows, ...rowsSlidingIn(virtualizer, rows, motion)]
  if (motion.anchor === 0) return shown
  const { headerRow } = motion.moving
  const held =
    (virtualizer.measurementsCache[headerRow]?.end ?? 0) + motion.anchor
  return shown.filter((row) => row.index === headerRow || row.end > held)
}

function plannedMotion(
  virtualizer: ListVirtualizer,
  section: ComponentListSection | undefined,
): SectionMotion | null {
  if (!section) return null
  const measurements = virtualizer.measurementsCache
  const top = currentScrollTop(virtualizer)
  const start = measurements[section.headerRow]?.start ?? top
  const anchor = clamp(top - start, 0, itemsExtent(measurements, section))
  return {
    category: section.category,
    closing: !section.collapsed,
    anchor,
    scrollTop: top - anchor,
  }
}

function shiftTransition(list: HTMLElement) {
  if (typeof list.getAnimations !== 'function') return null
  return (
    list
      .getAnimations()
      .find(
        (animation) =>
          'transitionProperty' in animation &&
          animation.transitionProperty === SHIFT_PROPERTY,
      ) ?? null
  )
}

function setShift(list: HTMLElement, offset: number, anchor: number) {
  list.style.setProperty(SHIFT_PROPERTY, `${offset}px`)
  list.style.setProperty(ANCHOR_PROPERTY, `${anchor}px`)
}

function clearShift(list: HTMLElement) {
  list.style.removeProperty(SHIFT_PROPERTY)
  list.style.removeProperty(ANCHOR_PROPERTY)
}

/** Reading the computed style commits the shift before the transition is restored. */
function jumpShift(list: HTMLElement, offset: number, anchor: number) {
  list.style.transition = 'none'
  setShift(list, offset, anchor)
  getComputedStyle(list).getPropertyValue(SHIFT_PROPERTY)
  list.style.removeProperty('transition')
}

/**
 * Scrolls back by `anchor` while the section's items stay held up by as much,
 * so the list looks the same and the collapse can run from the header.
 */
function rebase(
  list: HTMLElement,
  virtualizer: ListVirtualizer,
  { anchor, scrollTop }: SectionMotion,
) {
  jumpShift(list, -anchor, anchor)
  virtualizer.scrollToOffset(scrollTop)
}

/** Undoes {@link rebase} once a reversed collapse is open again. */
function restore(
  list: HTMLElement,
  virtualizer: ListVirtualizer,
  { anchor, scrollTop }: SectionMotion,
) {
  clearShift(list)
  virtualizer.scrollToOffset(scrollTop + anchor)
}

function runShift(list: HTMLElement, motion: SectionMotion, extent: number) {
  const { closing, anchor } = motion
  if (!closing && !shiftTransition(list)) jumpShift(list, -extent, anchor)
  setShift(list, closing ? -extent : -anchor, anchor)
  return shiftTransition(list)
}

function settleAfter(transition: Animation | null, settle: () => void) {
  if (!transition) {
    settle()
    return
  }
  let active = true
  const settleActive = () => {
    if (active) settle()
  }
  void transition.finished.then(settleActive, noop)
  return () => {
    active = false
  }
}

function findSection(
  sections: readonly ComponentListSection[],
  category: string | undefined,
) {
  return sections.find((section) => section.category === category)
}

interface ShiftOptions {
  listRef: RefObject<HTMLDivElement | null>
  motion: SectionMotion | null
  moving: ComponentListSection | undefined
  virtualizer: ListVirtualizer
  settle: (motion: SectionMotion) => void
}

function useShift({
  listRef,
  motion,
  moving,
  virtualizer,
  settle,
}: ShiftOptions) {
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    if (!motion) {
      clearShift(list)
      return
    }
    const measurements = virtualizer.measurementsCache
    const transition = moving
      ? runShift(list, motion, itemsExtent(measurements, moving))
      : null
    return settleAfter(transition, () => settle(motion))
  }, [listRef, motion, moving, virtualizer, settle])
}

interface SectionMotionOptions {
  virtualizer: ListVirtualizer
  sections: readonly ComponentListSection[]
  onToggle: (category: string) => void
}

/**
 * Animates category toggles through the list's `--section-shift`. A collapsing
 * section keeps its rows until the transition ends; below a stuck header, the
 * list first scrolls back to the header with the items held in place, and a
 * reversed collapse scrolls back to where it was.
 */
export function useSectionMotion({
  virtualizer,
  sections,
  onToggle,
}: SectionMotionOptions) {
  const listRef = useRef<HTMLDivElement>(null)
  const [motion, setMotion] = useState<SectionMotion | null>(null)
  const moving = findSection(sections, motion?.category)

  const commitToggle = useCallback(
    (category: string) => {
      const next = plannedMotion(virtualizer, findSection(sections, category))
      if (next && next.anchor > 0) virtualizer.scrollToOffset(next.scrollTop)
      onToggle(category)
    },
    [sections, virtualizer, onToggle],
  )

  const settle = useCallback(
    (settled: SectionMotion) => {
      const list = listRef.current
      if (settled.closing) onToggle(settled.category)
      else if (settled.anchor > 0 && list) restore(list, virtualizer, settled)
      setMotion(null)
    },
    [virtualizer, onToggle],
  )

  useShift({ listRef, motion, moving, virtualizer, settle })

  const start = useCallback(
    (category: string) => {
      const next = plannedMotion(virtualizer, findSection(sections, category))
      const list = listRef.current
      if (!next?.closing) onToggle(category)
      else if (next.anchor > 0 && list) rebase(list, virtualizer, next)
      setMotion(next)
    },
    [sections, virtualizer, onToggle],
  )

  const toggle = useCallback(
    (category: string) => {
      if (!motion) {
        start(category)
      } else if (motion.category === category) {
        setMotion({ ...motion, closing: !motion.closing })
      } else {
        settle(motion)
        commitToggle(category)
      }
    },
    [motion, start, settle, commitToggle],
  )

  const listMotion: ListMotion | null =
    motion && moving ? { ...motion, moving } : null
  return { listRef, motion: listMotion, toggle }
}
