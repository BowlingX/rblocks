import type { PropsWithChildren } from 'react'

import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { PageDocument, SchemaRegistry } from '#cms'
import type { InfiniteCanvasRef } from '#ui/canvas'

import { nextFrame } from '#ui/__fixtures__/pointer-events.js'

import { EditorCanvasProvider, useEditorCanvasContext } from './canvas/index.js'
import { useEditorStoreApi } from './editor-store-context.js'
import { useDocumentSwitchReset } from './use-document-switch-reset.js'

const docOf = (documentId: string) =>
  ({
    documentId,
    getNodeType: () => 'teaser',
  }) as unknown as PageDocument<SchemaRegistry>

const afterFrame = () => act(nextFrame)

const wrapper = ({ children }: PropsWithChildren) => (
  <EditorCanvasProvider>{children}</EditorCanvasProvider>
)

describe('useDocumentSwitchReset', () => {
  it('restores the camera a document was left with, and selects nothing', async () => {
    const [docA, docB] = [docOf('a'), docOf('b')]
    const { result, rerender } = renderHook(
      ({ doc }) => {
        useDocumentSwitchReset(doc, false)
        return { canvas: useEditorCanvasContext(), editor: useEditorStoreApi() }
      },
      { initialProps: { doc: docA }, wrapper },
    )
    const { canvas, editor } = result.current
    const animateTo = vi.fn()
    canvas.canvasRef.current = {
      animateTo,
      resetView: vi.fn(),
      getTransform: () => ({ x: 10, y: 20, scale: 2 }),
    } as unknown as InfiniteCanvasRef
    await afterFrame()

    act(() => {
      editor.getState().setSelected({
        iframeId: 'frame',
        nodeId: 'node',
        rect: null,
        isSymbol: false,
      })
    })
    rerender({ doc: docB })
    await afterFrame()
    expect(editor.getState().selectedNodeId).toBeNull()

    rerender({ doc: docA })
    await afterFrame()
    expect(animateTo).toHaveBeenCalledWith(10, 20, 2, true)
    expect(editor.getState().selectedNodeId).toBeNull()
  })
})
