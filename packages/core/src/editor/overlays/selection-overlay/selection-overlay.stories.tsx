'use client'

import { type ReactNode, useMemo, useState } from 'react'

import { getCanvasParts, parseScale } from '@rblocks/fixtures/canvas'
import { stubClipboard } from '@rblocks/fixtures/storybook'
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Play,
  Star,
  Trash2,
} from 'lucide-react'
import { expect, fireEvent, fn, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  createPageDocument,
  deriveSchemaRegistry,
  type ComponentRegistry,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import {
  defineComponent,
  field,
  type KnobPlacement,
  type KnobSide,
} from '#schema'
import {
  centerOf,
  createPointerEvent,
} from '#ui/__fixtures__/pointer-events.js'

import type {
  NodeOverlayAction,
  SpacingKnobBinding,
} from '../../canvas-controls/types.js'
import type { OverlayRect } from '../../store.js'

import { getActiveEditorCanvasStore } from '../../canvas/active-editor-canvas-store.js'
import { EditorCanvasProvider } from '../../canvas/editor-canvas-context.js'
import { getActiveEditorStore } from '../../editor-store-context.js'
import { awaitCanvasReady } from '../../stories/dnd-test-utils.js'
import { getNodeScreenPosition } from '../../utils.js'
import { OverlayStoryShell } from '../__fixtures__/overlay-story-shell.js'
import { SelectionOverlay } from './selection-overlay.js'

const meta = preview.meta({
  title: 'Editor/Selection Overlay',
  parameters: { layout: 'fullscreen' },
})

const baseRect: OverlayRect = { top: 140, left: 220, width: 420, height: 240 }
const NO_STUB_ACTIONS: NodeOverlayAction[] = []
const NO_STUB_KNOBS: StubKnobDef[] = []

function action(
  id: string,
  label: string,
  icon: ReactNode | undefined,
  run: () => void = () => {},
) {
  return { id, label, icon, disabled: false, run }
}

interface StubKnobDef {
  label: string
  side: KnobSide
  placement: KnobPlacement
  initial: number
  min?: number
  max?: number
  step?: number
  onWrite?: (value: number) => void
}

interface StandaloneOverlayProps {
  rect?: OverlayRect
  isSymbol?: boolean
  actions?: NodeOverlayAction[]
  knobDefs?: StubKnobDef[]
  onSelectParent?: () => void
  nodeLabel?: string
}

function StandaloneOverlay({
  rect = baseRect,
  isSymbol = false,
  actions = NO_STUB_ACTIONS,
  knobDefs = NO_STUB_KNOBS,
  onSelectParent,
  nodeLabel,
}: StandaloneOverlayProps) {
  const [values, setValues] = useState<Record<string, number>>({})
  const knobs = useMemo<SpacingKnobBinding[]>(
    () =>
      knobDefs.map((def) => {
        const key = `${def.label}:${def.side}:${def.placement}`
        return {
          key,
          side: def.side,
          placement: def.placement,
          label: def.label,
          min: def.min,
          max: def.max,
          step: def.step,
          formatLabel: (value: number) => `${def.label}: ${value}px`,
          read: () => values[key] ?? def.initial,
          subscribe: () => () => {},
          write: (value: number) => {
            def.onWrite?.(value)
            setValues((prev) => ({ ...prev, [key]: value }))
          },
          beginDragSession: () => {
            const start = values[key] ?? def.initial
            return {
              end: () => {},
              cancel: () => setValues((prev) => ({ ...prev, [key]: start })),
            }
          },
        }
      }),
    [knobDefs, values],
  )
  return (
    <EditorCanvasProvider>
      <SelectionOverlay
        rect={rect}
        iframeId="story-iframe"
        isSymbol={isSymbol}
        actions={actions}
        knobs={knobs}
        onSelectParent={onSelectParent}
        nodeLabel={nodeLabel}
      />
    </EditorCanvasProvider>
  )
}

/** Plain selection: parent button and drag handle, no node-id label. */
export const Selection = meta.story({
  render: () => (
    <StandaloneOverlay onSelectParent={fn()} nodeLabel="Padded Box" />
  ),
})

/** Symbol selection swaps the accent to the symbol color. */
export const SymbolSelection = meta.story({
  render: () => <StandaloneOverlay isSymbol onSelectParent={fn()} />,
})

/** Up to two schema actions render inline next to the parent button. */
export const WithActions = meta.story({
  render: () => (
    <StandaloneOverlay
      onSelectParent={fn()}
      actions={[
        action('prev', 'Previous slide', <ChevronLeft />),
        action('next', 'Next slide', <ChevronRight />),
      ]}
    />
  ),
})

/** More than two actions collapse into an overflow menu. */
export const WithOverflowMenu = meta.story({
  render: (_args, { parameters }) => (
    <StandaloneOverlay
      onSelectParent={fn()}
      actions={[
        action('prev', 'Previous slide', <ChevronLeft />),
        action('next', 'Next slide', <ChevronRight />),
        action('play', 'Toggle autoplay', <Play />),
        action('duplicate', 'Duplicate slide', <Copy />, parameters['runSpy']),
        action('remove', 'Remove slide', <Trash2 />),
      ]}
    />
  ),
  parameters: { runSpy: fn() },
  play: async ({ canvasElement, parameters, userEvent }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByRole('button', { name: 'Previous slide' })).toBeVisible()
    expect(canvas.getByRole('button', { name: 'Next slide' })).toBeVisible()
    expect(canvas.queryByRole('button', { name: 'Toggle autoplay' })).toBeNull()

    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('button', { name: 'More actions' }))
    await waitFor(() => expect(body.getByRole('menu')).toBeVisible())
    const items = body.getAllByRole('menuitem')
    expect(items.map((item) => item.textContent)).toEqual([
      'Toggle autoplay',
      'Duplicate slide',
      'Remove slide',
    ])
    await userEvent.click(
      body.getByRole('menuitem', { name: 'Duplicate slide' }),
    )
    expect(parameters['runSpy']).toHaveBeenCalledOnce()
  },
})

/** Knobs on every side, mixing inside and outside placement. */
export const KnobsInsideOutside = meta.story({
  render: () => (
    <StandaloneOverlay
      onSelectParent={fn()}
      knobDefs={[
        { label: 'Margin', side: 'top', placement: 'outside', initial: 24 },
        { label: 'Padding', side: 'top', placement: 'inside', initial: 16 },
        { label: 'Padding', side: 'bottom', placement: 'inside', initial: 16 },
        { label: 'Margin', side: 'left', placement: 'outside', initial: 8 },
        { label: 'Padding', side: 'right', placement: 'inside', initial: 12 },
      ]}
    />
  ),
})

function dispatchPointer(
  target: Element,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  x: number,
  y: number,
) {
  return fireEvent(target, createPointerEvent(type, x, y))
}

/** Dragging a knob shows the live badge and hatched region and writes the value. */
export const MidDrag = meta.story({
  render: (_args, { parameters }) => (
    <StandaloneOverlay
      onSelectParent={fn()}
      knobDefs={[
        {
          label: 'Margin',
          side: 'top',
          placement: 'outside',
          initial: 0,
          max: 200,
          onWrite: parameters['writeSpy'],
        },
      ]}
    />
  ),
  parameters: { writeSpy: fn() },
  play: async ({ canvasElement, parameters }) => {
    const canvas = within(canvasElement)
    const knob = canvas.getByRole('slider', { name: 'Margin' })
    const startX = baseRect.left + baseRect.width / 2
    const startY = baseRect.top

    await dispatchPointer(knob, 'pointerdown', startX, startY)
    await dispatchPointer(knob, 'pointermove', startX, startY - 40)
    await waitFor(() => {
      expect(canvas.getByText('Margin: 40px')).toBeVisible()
      expect(parameters['writeSpy']).toHaveBeenCalledWith(40)
    })
    await dispatchPointer(knob, 'pointerup', startX, startY - 40)
    expect(knob).toHaveAttribute('aria-valuenow', '40')

    await dispatchPointer(knob, 'pointerdown', startX, startY)
    await dispatchPointer(knob, 'pointermove', startX, startY - 20)
    await waitFor(() => expect(canvas.getByText('Margin: 60px')).toBeVisible())
    await fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => {
      expect(parameters['writeSpy']).toHaveBeenCalledWith(40)
      expect(knob).toHaveAttribute('aria-valuenow', '40')
    })
  },
})

/** Narrow nodes anchor the toolbar to the left viewport-safe edge. */
export const NarrowNode = meta.story({
  render: () => (
    <StandaloneOverlay
      rect={{ top: 140, left: 8, width: 48, height: 160 }}
      onSelectParent={fn()}
    />
  ),
})

/** Nodes at the viewport top flip the toolbar inside the selection. */
export const TopOfViewport = meta.story({
  render: () => (
    <StandaloneOverlay
      rect={{ top: 8, left: 220, width: 420, height: 200 }}
      onSelectParent={fn()}
    />
  ),
})

const paddedBoxSchema = defineComponent({
  type: 'paddedBox',
  displayLabel: 'Padded Box',
  props: field.object({
    padding: field.number({ label: 'Padding' }).min(0).max(200),
  }),
  defaultValues: () => ({ padding: 24 }),
  editor: {
    spacing: [{ field: 'padding', side: 'bottom' }],
  },
})

function PaddedBox({ padding }: { padding: number }) {
  return (
    <div style={{ padding, background: '#dbeafe' }}>
      <div style={{ height: 80, background: '#60a5fa' }} />
    </div>
  )
}

const knobRegistry = { paddedBox: paddedBoxSchema } satisfies SchemaRegistry
const knobComponentRegistry: ComponentRegistry<typeof knobRegistry> = {
  paddedBox: { schema: paddedBoxSchema, component: PaddedBox },
}

function overlayStoryRender(
  registry: ComponentRegistry<SchemaRegistry>,
  type: string,
) {
  return (
    _args: unknown,
    { parameters }: { parameters: Record<string, unknown> },
  ) => {
    const doc = createPageDocument({
      ydoc: new Y.Doc(),
      registry: deriveSchemaRegistry(registry),
    })
    parameters['doc'] = doc
    parameters['nodeId'] = doc.addNode('root', type, {})
    return (
      <OverlayStoryShell
        doc={doc}
        undoManager={doc.undoManager}
        iframeId="page-1"
        registry={registry}
      />
    )
  }
}

async function setupSelectedNode(
  canvasElement: HTMLElement,
  parameters: Record<string, unknown>,
) {
  const doc = parameters['doc'] as PageDocument<SchemaRegistry>
  const nodeId = parameters['nodeId'] as string
  const { iframe, canvasContent } = await awaitCanvasReady(
    canvasElement,
    nodeId,
  )
  await waitFor(() => {
    const pos = getNodeScreenPosition(canvasContent, iframe, nodeId)
    expect(pos).toBeTruthy()
    const target =
      canvasElement.ownerDocument.elementFromPoint(pos!.x, pos!.y) ?? window
    fireEvent.click(target, { clientX: pos!.x, clientY: pos!.y })
    expect(getActiveEditorStore().getState().selectedNodeId).toBe(nodeId)
  })
  return { doc, nodeId }
}

/**
 * Full-canvas knob drag: writes the bound Yjs field and the overlay rect
 * grows with the element in the same interaction.
 */
export const CanvasKnobDrag = meta.story({
  render: overlayStoryRender(knobComponentRegistry, 'paddedBox'),
  play: async ({ canvasElement, parameters }) => {
    const { doc, nodeId } = await setupSelectedNode(canvasElement, parameters)

    const canvas = within(canvasElement)
    const knob = await waitFor(() => canvas.getByRole('slider'))
    const initialHeight = getActiveEditorStore().getState().selectedRect!.height

    const knobRect = knob.getBoundingClientRect()
    const startX = knobRect.left + knobRect.width / 2
    const startY = knobRect.top + knobRect.height / 2
    await dispatchPointer(knob, 'pointerdown', startX, startY)
    await dispatchPointer(knob, 'pointermove', startX, startY - 40)

    await waitFor(() => {
      expect(doc.getNodeProps(nodeId)?.['padding']).toBe(64)
    })
    await waitFor(() => {
      const rect = getActiveEditorStore().getState().selectedRect!
      expect(rect.height).toBeGreaterThan(initialHeight)
    })
    await dispatchPointer(knob, 'pointerup', startX, startY - 40)
    expect(doc.undoManager.canUndo()).toBe(true)
  },
})

/** Native drag from the restyled handle still starts a node move. */
export const ToolbarDragHandle = meta.story({
  render: overlayStoryRender(knobComponentRegistry, 'paddedBox'),
  play: async ({ canvasElement, parameters }) => {
    const { nodeId } = await setupSelectedNode(canvasElement, parameters)

    const handle = canvasElement.querySelector('[data-toolbar-drag-handle]')!
    expect(handle).toBeTruthy()
    const dataTransfer = new DataTransfer()
    const event = new DragEvent('dragstart', {
      bubbles: true,
      cancelable: true,
      clientX: 0,
      clientY: 0,
    })
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer })
    await fireEvent(handle, event)

    await waitFor(() => {
      expect(getActiveEditorStore().getState().isDragging).toBe(true)
      expect(dataTransfer.getData('text/plain')).toBe(nodeId)
    })
    await fireEvent(
      handle,
      new DragEvent('dragend', { bubbles: true, cancelable: true }),
    )
    await waitFor(() =>
      expect(getActiveEditorStore().getState().isDragging).toBe(false),
    )
  },
})

const toggleBoxSchema = defineComponent({
  type: 'toggleBox',
  displayLabel: 'Toggle Box',
  props: field.object({
    open: field.boolean({ label: 'Open' }),
  }),
  defaultValues: () => ({ open: false }),
  editor: {
    actions: [
      {
        id: 'toggle-open',
        label: 'Toggle panel',
        icon: ({ open }) => (
          <span data-testid={open ? 'icon-open' : 'icon-closed'} />
        ),
        run: ({ props }) => {
          props.open = !props.open
        },
      },
      { id: 'static', label: 'Static action', icon: <Star />, run: () => {} },
    ],
  },
})

function ToggleBox({ open }: { open: boolean }) {
  return (
    <div style={{ height: 120, background: open ? '#86efac' : '#fca5a5' }} />
  )
}

const toggleRegistry = { toggleBox: toggleBoxSchema } satisfies SchemaRegistry
const toggleComponentRegistry: ComponentRegistry<typeof toggleRegistry> = {
  toggleBox: { schema: toggleBoxSchema, component: ToggleBox },
}

/** A function icon re-resolves against current prop values when an action runs. */
export const DynamicActionIcon = meta.story({
  render: overlayStoryRender(toggleComponentRegistry, 'toggleBox'),
  play: async ({ canvasElement, parameters, userEvent }) => {
    const { doc, nodeId } = await setupSelectedNode(canvasElement, parameters)

    const canvas = within(canvasElement)
    const toggle = await waitFor(() =>
      canvas.getByRole('button', { name: 'Toggle panel' }),
    )
    expect(within(toggle).getByTestId('icon-closed')).toBeInTheDocument()
    const staticButton = canvas.getByRole('button', { name: 'Static action' })
    expect(staticButton.querySelector('svg')).toBeTruthy()

    await userEvent.click(toggle)
    expect(doc.getNodeProps(nodeId)?.['open']).toBe(true)
    await waitFor(() =>
      expect(within(toggle).getByTestId('icon-open')).toBeInTheDocument(),
    )
  },
})

const brokenCardSchema = defineComponent({
  type: 'brokenCard',
  displayLabel: 'Broken Card',
  props: field.object({}),
  defaultValues: () => ({}),
})

function BrokenCard(): never {
  throw new Error('Broken Card needs a title')
}

const brokenRegistry = { brokenCard: brokenCardSchema } satisfies SchemaRegistry
const brokenComponentRegistry: ComponentRegistry<typeof brokenRegistry> = {
  brokenCard: { schema: brokenCardSchema, component: BrokenCard },
}

const writeClipboardText = fn()

/** A component that throws on the canvas stays selectable, and its toolbar copies the error details. */
export const CopyRenderErrorDetails = meta.story({
  beforeEach: () => {
    writeClipboardText.mockClear()
    stubClipboard(writeClipboardText)
  },
  render: overlayStoryRender(brokenComponentRegistry, 'brokenCard'),
  play: async ({ canvasElement, parameters, userEvent }) => {
    await setupSelectedNode(canvasElement, parameters)

    const copy = await within(canvasElement).findByRole('button', {
      name: 'Copy error details',
    })
    await userEvent.click(copy)
    await waitFor(() =>
      expect(writeClipboardText).toHaveBeenCalledWith(
        expect.stringMatching(
          /^Error: Broken Card needs a title\n[\s\S]*Component stack:[\s\S]*BrokenCard/u,
        ),
      ),
    )
  },
})

function getToolbarParts(canvasElement: HTMLElement) {
  const handle = canvasElement.querySelector('[data-toolbar-drag-handle]')!
  return {
    handle,
    overlayRoot: handle.closest<HTMLElement>('[data-canvas-overlay]')!,
    ...getCanvasParts(canvasElement),
  }
}

function awaitOverlayVisibility(
  overlayRoot: HTMLElement,
  visibility: 'hidden' | 'visible',
) {
  return waitFor(() =>
    expect(getComputedStyle(overlayRoot).visibility).toBe(visibility),
  )
}

/** Wheel gestures over the toolbar zoom and pan the canvas, hiding the controls while transforming. */
export const WheelOverToolbar = meta.story({
  render: overlayStoryRender(knobComponentRegistry, 'paddedBox'),
  play: async ({ canvasElement, parameters }) => {
    await setupSelectedNode(canvasElement, parameters)
    const { handle, overlayRoot, camera } = getToolbarParts(canvasElement)
    const { x, y } = centerOf(handle)

    handle.dispatchEvent(
      new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        ctrlKey: true,
        deltaY: -80,
        clientX: x,
        clientY: y,
      }),
    )
    expect(parseScale(camera.style.transform)).toBeGreaterThan(1)
    await awaitOverlayVisibility(overlayRoot, 'hidden')

    const midTransform = camera.style.transform
    handle.dispatchEvent(
      new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaX: -30,
        deltaY: -20,
        clientX: x,
        clientY: y,
      }),
    )
    expect(camera.style.transform).not.toBe(midTransform)

    await awaitOverlayVisibility(overlayRoot, 'visible')
  },
})

/** Hand tool makes the controls inert so drag-to-pan works over them. */
export const HandToolPanOverToolbar = meta.story({
  render: overlayStoryRender(knobComponentRegistry, 'paddedBox'),
  play: async ({ canvasElement, parameters }) => {
    await setupSelectedNode(canvasElement, parameters)
    const { handle, overlayRoot, camera, root } = getToolbarParts(canvasElement)
    const { store } = getActiveEditorCanvasStore()!
    const { x, y } = centerOf(handle)

    store.getState().setTool('hand')
    await awaitOverlayVisibility(overlayRoot, 'hidden')
    const hit = canvasElement.ownerDocument.elementFromPoint(x, y)
    expect(hit && root.contains(hit)).toBe(true)

    const before = camera.style.transform
    await dispatchPointer(root, 'pointerdown', x, y)
    await dispatchPointer(root, 'pointermove', x - 60, y - 40)
    await waitFor(() => expect(camera.style.transform).not.toBe(before))
    await dispatchPointer(root, 'pointerup', x - 60, y - 40)

    store.getState().setTool('select')
    await awaitOverlayVisibility(overlayRoot, 'visible')
  },
})

/** Space-hold arms drag mode even while a toolbar button holds focus. */
export const SpaceHoldWithFocusedToolbarButton = meta.story({
  render: overlayStoryRender(toggleComponentRegistry, 'toggleBox'),
  play: async ({ canvasElement, parameters }) => {
    await setupSelectedNode(canvasElement, parameters)
    const button = await waitFor(() =>
      within(canvasElement).getByRole('button', { name: 'Static action' }),
    )
    button.focus()

    const { store } = getActiveEditorCanvasStore()!
    await fireEvent.keyDown(window, { code: 'Space', key: ' ' })
    await waitFor(() => expect(store.getState().spaceDragActive).toBe(true))
    expect(canvasElement.ownerDocument.activeElement).not.toBe(button)

    await fireEvent.keyUp(window, { code: 'Space', key: ' ' })
    await waitFor(() => expect(store.getState().spaceDragActive).toBe(false))
  },
})

/** A knob drag in progress keeps writing while space-hold hides the overlay. */
export const KnobDragSurvivesSpaceHold = meta.story({
  render: overlayStoryRender(knobComponentRegistry, 'paddedBox'),
  play: async ({ canvasElement, parameters }) => {
    const { doc, nodeId } = await setupSelectedNode(canvasElement, parameters)
    const knob = await waitFor(() => within(canvasElement).getByRole('slider'))
    const { x, y } = centerOf(knob)

    await dispatchPointer(knob, 'pointerdown', x, y)
    await dispatchPointer(knob, 'pointermove', x, y - 20)
    await waitFor(() => expect(doc.getNodeProps(nodeId)?.['padding']).toBe(44))

    await fireEvent.keyDown(window, { code: 'Space', key: ' ' })
    await dispatchPointer(knob, 'pointermove', x, y - 40)
    await waitFor(() => expect(doc.getNodeProps(nodeId)?.['padding']).toBe(64))
    await dispatchPointer(knob, 'pointerup', x, y - 40)
    await fireEvent.keyUp(window, { code: 'Space', key: ' ' })
  },
})
