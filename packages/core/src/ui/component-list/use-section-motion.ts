'use client'

import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import type { VirtualItem, Virtualizer } from '@tanstack/react-virtual'

import { noop } from 'es-toolkit'

import {
  type ComponentListSection,
  sectionRowCount,
} from './component-list-rows.js'

type ListVirtualizer = Virtualizer<HTMLDivElement, Element>

interface SectionMotion {
  category: string
  closing: boolean
}

export type SectionMotionRole = 'resize' | 'shift'

const SHIFT_PROPERTY = '--section-shift'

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

function viewportEnd(virtualizer: ListVirtualizer) {
  return (virtualizer.scrollOffset ?? 0) + (virtualizer.scrollRect?.height ?? 0)
}

function firstRowAfter(
  rows: readonly VirtualItem[],
  moving: ComponentListSection,
) {
  const nextRendered = (rows.at(-1)?.index ?? -1) + 1
  return Math.max(nextRendered, moving.headerRow + sectionRowCount(moving))
}

export function sectionMotion(
  section: ComponentListSection,
  moving: ComponentListSection | undefined,
  closing: boolean,
): { role?: SectionMotionRole; collapsed: boolean } {
  if (!moving || section.headerRow < moving.headerRow) {
    return { collapsed: section.collapsed }
  }
  if (section !== moving) return { role: 'shift', collapsed: section.collapsed }
  return { role: 'resize', collapsed: section.collapsed || closing }
}

/** Reads by index: the measurements are a lazy view that `slice` and `filter` skip. */
function rowsStartingBefore(
  measurements: readonly VirtualItem[],
  from: number,
  until: number,
) {
  const rows: VirtualItem[] = []
  for (let index = from; index < measurements.length; index++) {
    const row = measurements[index]
    if (!row || row.start >= until) break
    rows.push(row)
  }
  return rows
}

export function renderedRows(
  virtualizer: ListVirtualizer,
  moving?: ComponentListSection,
) {
  const rows = virtualizer.getVirtualItems()
  if (!moving) return rows
  const measurements = virtualizer.measurementsCache
  const until = viewportEnd(virtualizer) + itemsExtent(measurements, moving)
  const from = firstRowAfter(rows, moving)
  return [...rows, ...rowsStartingBefore(measurements, from, until)]
}

function stuckHeaderStart(
  virtualizer: ListVirtualizer,
  section: ComponentListSection,
) {
  const header = virtualizer.measurementsCache[section.headerRow]
  if (!header) return null
  return (virtualizer.scrollOffset ?? 0) > header.start ? header.start : null
}

function plannedMotion(
  virtualizer: ListVirtualizer,
  section: ComponentListSection | undefined,
): SectionMotion | null {
  if (!section) return null
  const { category } = section
  if (section.collapsed) return { category, closing: false }
  if (stuckHeaderStart(virtualizer, section) !== null) return null
  return { category, closing: true }
}

function anchorStuckHeader(
  virtualizer: ListVirtualizer,
  section: ComponentListSection | undefined,
) {
  if (!section || section.collapsed) return
  const start = stuckHeaderStart(virtualizer, section)
  if (start !== null) virtualizer.scrollToOffset(start)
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

function setShift(list: HTMLElement, offset: number) {
  list.style.setProperty(SHIFT_PROPERTY, `${offset}px`)
}

/** Reading the computed style commits the shift before the transition is restored. */
function jumpShift(list: HTMLElement, offset: number) {
  list.style.transition = 'none'
  setShift(list, offset)
  getComputedStyle(list).getPropertyValue(SHIFT_PROPERTY)
  list.style.removeProperty('transition')
}

function runShift(list: HTMLElement, motion: SectionMotion, extent: number) {
  if (!motion.closing && !shiftTransition(list)) jumpShift(list, -extent)
  setShift(list, motion.closing ? -extent : 0)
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
      list.style.removeProperty(SHIFT_PROPERTY)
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
 * section keeps its rows until the transition ends; a stuck header collapses at once.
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
      anchorStuckHeader(virtualizer, findSection(sections, category))
      onToggle(category)
    },
    [sections, virtualizer, onToggle],
  )

  const settle = useCallback(
    (settled: SectionMotion) => {
      if (settled.closing) commitToggle(settled.category)
      setMotion(null)
    },
    [commitToggle],
  )

  useShift({ listRef, motion, moving, virtualizer, settle })

  const start = useCallback(
    (category: string) => {
      const next = plannedMotion(virtualizer, findSection(sections, category))
      if (!next) commitToggle(category)
      else if (!next.closing) onToggle(category)
      setMotion(next)
    },
    [sections, virtualizer, commitToggle, onToggle],
  )

  const toggle = useCallback(
    (category: string) => {
      if (!motion) {
        start(category)
      } else if (motion.category === category) {
        setMotion({ category, closing: !motion.closing })
      } else {
        settle(motion)
        commitToggle(category)
      }
    },
    [motion, start, settle, commitToggle],
  )

  return { listRef, moving, closing: motion?.closing === true, toggle }
}
