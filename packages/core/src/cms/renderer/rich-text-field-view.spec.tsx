import { createContext, use } from 'react'

import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type {
  RichTextActivation,
  RichTextActivationState,
} from './rich-text-activation.js'

import {
  createRichBlockDocument,
  mountedEditor,
} from '../__tests__/rich-block-document.js'
import { PageRenderer } from './index.js'

const INACTIVE: RichTextActivationState = { active: false }
const FieldState = createContext(INACTIVE)

const controlled: RichTextActivation = {
  Field: ({ children }) => children(use(FieldState)),
  Chrome: ({ nodeId, fieldPath, doc }) => (
    <span data-testid="chrome">{`${doc.documentId}/${nodeId}:${fieldPath}`}</span>
  ),
}

function renderBlock(
  richTextActivation?: RichTextActivation,
  state = INACTIVE,
) {
  const { doc, nodeId, registry } = createRichBlockDocument()
  const page = (next: RichTextActivationState) => (
    <FieldState value={next}>
      <PageRenderer
        doc={doc}
        registry={registry}
        richTextActivation={richTextActivation}
      />
    </FieldState>
  )
  const { container, rerender } = render(page(state))
  const activate = async (next: RichTextActivationState) => {
    rerender(page(next))
    await act(() => new Promise((resolve) => setTimeout(resolve)))
  }
  return {
    doc,
    nodeId,
    container,
    activate,
    editor: () => mountedEditor(container),
    editable: () =>
      container
        .querySelector('[contenteditable]')
        ?.getAttribute('contenteditable'),
  }
}

afterEach(cleanup)

describe('RichTextFieldView', () => {
  it('renders read-only without an activation', () => {
    const { editable } = renderBlock()
    expect(editable()).toBe('false')
    expect(screen.getByText('Hello')).toBeTruthy()
    expect(screen.queryByTestId('chrome')).toBeNull()
  })

  it('edits in place and mounts the chrome while the activation reports the field active', () => {
    const { doc, nodeId, editable } = renderBlock(controlled, { active: true })
    expect(editable()).toBe('true')
    expect(screen.getByTestId('chrome').textContent).toBe(
      `${doc.documentId}/${nodeId}:body`,
    )
  })
})

describe('initialSelection', () => {
  it('places the caret at the end of the field by default', async () => {
    const { activate, editor } = renderBlock(controlled)
    await activate({ active: true })
    expect(editor().state.selection.from).toBe(6)
  })

  it('places the caret at a document position', async () => {
    const { activate, editor } = renderBlock(controlled)
    await activate({ active: true, initialSelection: 3 })
    expect(editor().state.selection.from).toBe(3)
  })

  it('selects a range of document positions', async () => {
    const { activate, editor } = renderBlock(controlled)
    await activate({ active: true, initialSelection: { from: 2, to: 4 } })
    const { from, to } = editor().state.selection
    expect([from, to]).toEqual([2, 4])
  })

  it('places the caret of a field that mounts active only when asked to', async () => {
    const unasked = renderBlock(controlled, {
      active: true,
      initialSelection: 3,
    })
    await act(async () => {})
    expect(unasked.editor().state.selection.from).not.toBe(3)
    cleanup()

    const asked = renderBlock(controlled, {
      active: true,
      initialSelection: 3,
      focusOnMount: true,
    })
    await act(async () => {})
    expect(asked.editor().state.selection.from).toBe(3)
  })

  it('places the caret nearest a point in the frame', async () => {
    const { activate, editor } = renderBlock(controlled)
    const posAtCoords = vi
      .spyOn(editor().view, 'posAtCoords')
      .mockReturnValue({ pos: 2, inside: -1 })
    await activate({ active: true, initialSelection: { x: 10, y: 20 } })
    expect(posAtCoords).toHaveBeenCalledWith({ left: 10, top: 20 })
    expect(editor().state.selection.from).toBe(2)
  })
})

describe('active field isolation', () => {
  function clickNode(container: HTMLElement) {
    const outside = vi.fn()
    container.addEventListener('click', outside)
    const field = container.querySelector('[data-richtext-field]')!
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    field.parentElement!.dispatchEvent(click)
    return { outside, click }
  }

  function press(key: string) {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
    })
    document.dispatchEvent(event)
    return event
  }

  it('keeps clicks on the node, Tab and Escape inside the active field', async () => {
    const onExit = vi.fn()
    const { container, activate } = renderBlock(controlled)
    await activate({ active: true, onExit })

    const { outside, click } = clickNode(container)
    expect(click.defaultPrevented).toBe(true)
    expect(outside).not.toHaveBeenCalled()
    expect(press('Tab').defaultPrevented).toBe(true)
    expect(press('Escape').defaultPrevented).toBe(true)
    expect(onExit).toHaveBeenCalledOnce()
  })

  it('lets clicks and keys through while the field is inactive', () => {
    const { container } = renderBlock(controlled)
    const { outside, click } = clickNode(container)
    expect(click.defaultPrevented).toBe(false)
    expect(outside).toHaveBeenCalledOnce()
    expect(press('Tab').defaultPrevented).toBe(false)
  })
})
