import { renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

import { useWorkspaceTarget } from '#app/routes/editor/use-workspace-kind.js'

import { useOpenSitePreview } from './use-open-site-preview.js'
import { usePreviewResolution } from './use-preview-resolution.js'
import { usePreviewTarget } from './use-preview-target.js'
import { useSitePreviewActions } from './use-site-preview-actions.js'

vi.mock('#app/routes/editor/use-workspace-kind.js')
vi.mock('./use-open-site-preview.js')
vi.mock('./use-preview-resolution.js')
vi.mock('./use-preview-target.js')

const open = vi.fn()
const target = {
  documentId: 'document',
  variantId: 'variant',
  isNested: false,
  isTemplate: false,
  loading: false,
}
const resolution = {
  source: 'draft' as const,
  at: null,
  selectedVariantId: 'variant',
  read: null,
  resolvedVariantId: 'variant',
  activeAtDateId: 'baseline',
}

beforeEach(() => {
  open.mockClear()
  vi.mocked(useWorkspaceTarget).mockReturnValue({
    kind: 'document',
    treeRowId: 'tree',
  })
  vi.mocked(usePreviewTarget).mockReturnValue(target)
  vi.mocked(usePreviewResolution).mockReturnValue(resolution)
  vi.mocked(useOpenSitePreview).mockReturnValue({
    enabled: true,
    pending: false,
    open,
  })
})

it('launches only on selection, using the draft variant and the current live page', () => {
  const { result, rerender } = renderHook(useSitePreviewActions)
  rerender()
  expect(open).not.toHaveBeenCalled()
  result.current!.onOpenDraft()
  expect(open).toHaveBeenCalledExactlyOnceWith(
    { documentId: 'document' },
    false,
    { at: null, variants: ['variant'] },
  )
  open.mockClear()
  result.current!.onOpenLive()
  expect(open).toHaveBeenCalledExactlyOnceWith({ documentId: 'document' }, true)
})

it('uses the simulated date instead of pinning a variant', () => {
  const { result, rerender } = renderHook(useSitePreviewActions)
  const at = '2031-12-24T12:00:00.000Z'
  vi.mocked(usePreviewResolution).mockReturnValue({ ...resolution, at })
  rerender()
  result.current!.onOpenDraft()
  expect(open).toHaveBeenCalledExactlyOnceWith(
    { documentId: 'document' },
    false,
    { at, variants: [] },
  )
})

it.each([{ documentId: null }, { isNested: true }, { isTemplate: true }])(
  'omits site actions for an unavailable target: %j',
  (patch) => {
    vi.mocked(usePreviewTarget).mockReturnValue({ ...target, ...patch })
    expect(renderHook(useSitePreviewActions).result.current).toBeNull()
    expect(open).not.toHaveBeenCalled()
  },
)

it('omits site actions for symbols and unconfigured sites', () => {
  vi.mocked(useWorkspaceTarget).mockReturnValue({
    kind: 'symbol',
    treeRowId: 'tree',
  })
  const { result, rerender } = renderHook(useSitePreviewActions)
  expect(result.current).toBeNull()
  vi.mocked(useWorkspaceTarget).mockReturnValue({
    kind: 'document',
    treeRowId: 'tree',
  })
  vi.mocked(useOpenSitePreview).mockReturnValue({
    enabled: false,
    pending: false,
    open,
  })
  rerender()
  expect(result.current).toBeNull()
})

it('shares the pending state with either menu presentation', () => {
  vi.mocked(useOpenSitePreview).mockReturnValue({
    enabled: true,
    pending: true,
    open,
  })
  expect(renderHook(useSitePreviewActions).result.current?.disabled).toBe(true)
})
