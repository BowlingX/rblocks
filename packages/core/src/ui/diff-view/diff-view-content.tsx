'use client'

import { useMemo } from 'react'

import { MultiFileDiff } from '@pierre/diffs/react'

import { useResolvedColorScheme } from '#ui/theme'

import type { DiffViewProps } from './diff-view.js'

import { HIGHLIGHTER, THEMES } from './highlighter.js'

export function DiffViewContent({
  before,
  after,
  name,
  layout = 'split',
  className,
}: DiffViewProps) {
  const themeType = useResolvedColorScheme()
  const options = useMemo(
    () => ({
      diffStyle: layout,
      theme: THEMES,
      themeType,
      overflow: 'wrap' as const,
      disableFileHeader: true,
      diffIndicators: 'bars' as const,
      preferredHighlighter: HIGHLIGHTER.preferredHighlighter,
    }),
    [layout, themeType],
  )
  const oldFile = useMemo(() => ({ name, contents: before }), [name, before])
  const newFile = useMemo(() => ({ name, contents: after }), [name, after])
  return (
    <MultiFileDiff
      oldFile={oldFile}
      newFile={newFile}
      options={options}
      className={className}
      disableWorkerPool
    />
  )
}
