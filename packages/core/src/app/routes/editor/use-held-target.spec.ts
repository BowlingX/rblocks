import { renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'

import type { DocumentTarget } from './workspace-path.js'

import { useHeldTarget } from './use-held-target.js'

const openTarget: DocumentTarget = {
  treeRowId: 'row-a',
  kind: 'document',
  documentId: 'doc-a',
  variantId: 'variant-a',
}

interface Props {
  current: DocumentTarget | null
  treeRowId: string
  loading?: boolean
  error?: Error
}

function renderHeldTarget() {
  return renderHook(
    ({ current, treeRowId, loading = false, error }: Props) =>
      useHeldTarget(current, { treeRowId, kind: 'document', loading, error }),
    { initialProps: { current: openTarget, treeRowId: 'row-a' } as Props },
  )
}

it('holds the open target across a failed query of its own node', () => {
  const { result, rerender } = renderHeldTarget()

  rerender({ current: null, treeRowId: 'row-a', error: new Error('offline') })

  expect(result.current).toBe(openTarget)
})

it('throws when the query of a newly opened node fails', () => {
  const { result, rerender } = renderHeldTarget()

  rerender({ current: null, treeRowId: 'row-b', loading: true })
  expect(result.current).toBe(openTarget)

  expect(() =>
    rerender({
      current: null,
      treeRowId: 'row-b',
      error: new Error('offline'),
    }),
  ).toThrow('offline')
})
