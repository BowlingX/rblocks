'use client'

import { Suspense, lazy, useMemo } from 'react'

import { preloadHighlighter } from '@pierre/diffs'

import { DiffViewSkeleton } from './diff-view-skeleton.js'
import { HIGHLIGHTER } from './highlighter.js'

// The highlighter loads with the chunk: a diff mounted before it is ready
// stays blank once React strict mode remounts it.
const DiffViewContent = lazy(() =>
  Promise.all([
    import('#ui/diff-view/diff-view-content.jsx'),
    preloadHighlighter(HIGHLIGHTER),
  ]).then(([m]) => ({ default: m.DiffViewContent })),
)

const MIN_SKELETON_LINES = 3
const MAX_SKELETON_LINES = 12

function skeletonLines(before: string, after: string) {
  const longest = Math.max(before.split('\n').length, after.split('\n').length)
  return Math.min(MAX_SKELETON_LINES, Math.max(MIN_SKELETON_LINES, longest))
}

export interface DiffViewProps {
  /** Text before the change; empty for an addition. */
  before: string
  /** Text after the change; empty for a removal. */
  after: string
  /** File name whose extension picks the syntax highlighting. */
  name: string
  layout?: 'split' | 'unified'
  className?: string
}

/** Syntax-highlighted diff of two texts, split or unified, following the theme; renders and grammars load on first use. */
export function DiffView(props: DiffViewProps) {
  const { before, after, layout, className } = props
  const lines = useMemo(() => skeletonLines(before, after), [before, after])
  return (
    <Suspense
      fallback={
        <DiffViewSkeleton lines={lines} layout={layout} className={className} />
      }
    >
      <DiffViewContent {...props} />
    </Suspense>
  )
}
