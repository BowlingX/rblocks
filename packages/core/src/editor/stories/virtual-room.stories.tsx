'use client'

import { expect, fireEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { getActiveEditorCanvasStore } from '#editor/canvas/active-editor-canvas-store.js'
import { getActiveEditorStore } from '#editor/editor-store-context.jsx'

import {
  createBuildScenario,
  createInterruptedScenario,
  getActiveVirtualRoomDoc,
  RECOVERY_PANEL_TITLE,
  ScrubbedRoomStory,
  TYPED_NOTE_TEXT,
  VirtualRoomStory,
} from './virtual-room.story-fixtures.js'

const meta = preview.meta({
  title: 'Editor/Virtual Room',
  parameters: { layout: 'fullscreen' },
})

const buildScenario = createBuildScenario()

/**
 * A `RoomVirtualizer` turns the plain editor into a local multiplayer room:
 * the agent builds the document section by section with animated editing
 * markers and char-by-char typing, a second virtual user moves a named
 * cursor onto the result — and none of it lands in the visitor's undo stack.
 */
export const BuildsPageWithTwoParticipants = meta.story({
  render: () => <VirtualRoomStory scenario={buildScenario} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const doc = getActiveVirtualRoomDoc()

    const iframe = await waitFor(() =>
      canvas.getByTestId<HTMLIFrameElement>('canvas-iframe'),
    )

    await waitFor(
      () => {
        const indicator = canvas
          .getAllByTestId('remote-editing-indicator')
          .find((element) => element.textContent?.includes('Ada'))
        expect(indicator).toBeTruthy()
      },
      { timeout: 10_000 },
    )

    await waitFor(
      () => {
        expect(iframe.contentDocument?.body?.textContent).toContain(
          TYPED_NOTE_TEXT,
        )
      },
      { timeout: 10_000 },
    )

    expect(canvas.getAllByText('Panel').length).toBeGreaterThan(0)

    await waitFor(
      () => {
        expect(canvas.getByText('Mara')).toBeTruthy()
      },
      { timeout: 10_000 },
    )

    expect(doc.undoManager.undoStack).toHaveLength(0)
  },
})

const interruptedScenario = createInterruptedScenario()

/**
 * The visitor can interfere at any time: deleting the section the agent is
 * about to fill makes the dependent actions skip silently, and the scenario
 * continues with the next section instead of crashing the page.
 */
export const VisitorEditsDuringBuild = meta.story({
  render: () => <VirtualRoomStory scenario={interruptedScenario} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const doc = getActiveVirtualRoomDoc()

    await waitFor(() => {
      expect(doc.getChildren('root')).toHaveLength(1)
    })
    doc.deleteNode(doc.getChildren('root')[0]!)

    await waitFor(
      () => {
        const children = doc.getChildren('root')
        expect(children).toHaveLength(1)
        expect(doc.getNodeField(children[0]!, 'title')).toBe(
          RECOVERY_PANEL_TITLE,
        )
      },
      { timeout: 10_000 },
    )

    const iframe = canvas.getByTestId<HTMLIFrameElement>('canvas-iframe')
    await waitFor(() => {
      expect(iframe.contentDocument?.body?.textContent).toContain(
        RECOVERY_PANEL_TITLE,
      )
    })
  },
})

/** With a playhead the room follows a position, here a slider, forwards and backwards. */
export const ScrubsForwardsAndBackwards = meta.story({
  render: () => <ScrubbedRoomStory />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const seek = (value: number) =>
      fireEvent.change(canvas.getByLabelText('Playhead'), { target: { value } })
    const iframe = await canvas.findByTestId<HTMLIFrameElement>('canvas-iframe')
    const page = () => iframe.contentDocument?.body?.textContent
    const zoom = () => getActiveEditorCanvasStore()!.store.getState().zoom
    const selectedNodeId = () =>
      getActiveEditorStore().getState().selectedNodeId
    const inspector = () =>
      canvas.getByRole('complementary', { hidden: true, name: 'Inspector' })
    await waitFor(() => expect(page()).toContain('Drop a component here'))
    await waitFor(() => expect(zoom()).toBe(100))

    const selections: (string | null)[] = []
    const unsubscribe = getActiveEditorStore().subscribe((state) => {
      if (state.selectedNodeId !== selections.at(-1)) {
        selections.push(state.selectedNodeId)
      }
    })
    seek(2)
    await waitFor(() =>
      expect(selections.slice(-2)).toEqual([expect.any(String), null]),
    )
    unsubscribe()
    expect(page()).toContain(TYPED_NOTE_TEXT)

    seek(1.3)
    await waitFor(() => {
      expect(selectedNodeId()).toBe(selections.at(-2))
      expect(inspector()).toHaveProperty('inert', false)
    })
    seek(1.6)
    await waitFor(() => expect(zoom()).toBeLessThan(100))

    seek(0.4)
    await waitFor(() => {
      expect(page()).toContain('Built live')
      expect(page()).not.toContain(TYPED_NOTE_TEXT)
      expect(selectedNodeId()).toBeNull()
      expect(inspector()).toHaveProperty('inert', true)
      expect(zoom()).toBe(100)
    })

    seek(0)
    await waitFor(() => expect(page()).toContain('Drop a component here'))
  },
})
