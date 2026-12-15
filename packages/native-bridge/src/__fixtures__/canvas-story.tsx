import type { CSSProperties, ReactNode } from 'react'

import type { PageDocument } from '@rblocks/core/cms'
import type { Decorator } from '@storybook/react-vite'

import { LanguageProviderBase } from '@rblocks/core/internal/app/intl/language-provider.jsx'
import { createVirtualAwareness } from '@rblocks/core/internal/editor/virtual-room/virtual-awareness.js'
import { PresenceAvatarBase } from '@rblocks/core/internal/sync/presence-avatar-base.js'
import { roomWrapper } from '@rblocks/core/internal/tiptap/__fixtures__/collab-fragment.js'
import { nextFrame } from '@rblocks/core/internal/ui/__fixtures__/pointer-events.js'
import { getRenderedScale } from '@rblocks/core/ui/canvas'
import { expect, waitFor } from 'storybook/test'

import type { Configure, Point, Rect } from '#protocol'

import { BridgeSession } from '#bridge'
import { type Hello } from '#bridge/bridge-runtime.js'
import { WORLD } from '#canvas'
import { RemotePresence } from '#presence'
import { useNativeLanguage } from '#session/native-language.js'
import { CanvasSurface } from '#surfaces'

import { demoRegistry, type demoSchemas } from './demo-document.js'
import { createNativePeer, type NativePeer } from './native-peer.js'

export const AVATAR_BASE = '/avatars/'

const NATIVE_BACKDROP: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'light-dark(#f2f2f4, #1c1c1e)',
}

/** Paints a plain backdrop behind the transparent canvas, where native draws its own; the canvas still scrolls the document. */
export const withNativeBackdrop: Decorator = (Story) => (
  <>
    <div style={NATIVE_BACKDROP} />
    <Story />
  </>
)

interface StoryDocument {
  doc: PageDocument<typeof demoSchemas>
  ids: Record<string, string>
}

function createSurfaceStory<T extends StoryDocument>(
  create: () => T,
  configuration: Partial<Configure> = {},
) {
  const document = create()
  const awareness = createVirtualAwareness(document.doc.ydoc.clientID)
  return {
    peer: createNativePeer(configuration),
    awareness,
    Room: roomWrapper(awareness),
    ...document,
  }
}

type SurfaceStoryState<T extends StoryDocument = StoryDocument> = ReturnType<
  typeof createSurfaceStory<T>
>

/** Renders `children` in the language native configures. */
export function NativeLanguage({ children }: { children: ReactNode }) {
  const { locale, timeZone } = useNativeLanguage()
  return (
    <LanguageProviderBase locale={locale} timeZone={timeZone}>
      {children}
    </LanguageProviderBase>
  )
}

function SurfaceStory({
  story,
  surface,
  localized,
  children,
}: {
  story: SurfaceStoryState
  surface: Hello['surface']
  localized: boolean
  children: ReactNode
}) {
  const { Room } = story
  const content = (
    <PresenceAvatarBase value={AVATAR_BASE}>
      <Room>
        <RemotePresence>{children}</RemotePresence>
      </Room>
    </PresenceAvatarBase>
  )
  return (
    <BridgeSession transport={story.peer.transport} surface={surface}>
      {localized ? <NativeLanguage>{content}</NativeLanguage> : content}
    </BridgeSession>
  )
}

/** The story of each story in a file: a native peer and the document `create` builds in a room whose awareness the story drives, built by `fresh` before each and rendered by `render` as `content` renders it on `surface`, or by `renderLocalized` in the language native configures. */
export function surfaceStories<T extends StoryDocument>(
  create: () => T,
  surface: Hello['surface'],
  content: (story: SurfaceStoryState<T>) => ReactNode,
) {
  let story: SurfaceStoryState<T> | null = null
  const current = () => {
    if (!story) throw new Error('surfaceStories needs `fresh` in beforeEach')
    return story
  }
  const renderStory = (localized: boolean) => (
    <SurfaceStory story={current()} surface={surface} localized={localized}>
      {content(current())}
    </SurfaceStory>
  )
  return {
    current,
    fresh: (configuration?: Partial<Configure>) => () => {
      story = createSurfaceStory(create, configuration)
    },
    render: () => renderStory(false),
    renderLocalized: () => renderStory(true),
  }
}

/** `surfaceStories` of the canvas surface. */
export function canvasStories<T extends StoryDocument>(create: () => T) {
  return surfaceStories(create, 'canvas', ({ doc }) => (
    <CanvasSurface doc={doc} registry={demoRegistry} />
  ))
}

function canvasRoot() {
  const root = document.querySelector<HTMLElement>(
    '[data-testid="native-canvas"]',
  )
  if (!root) throw new Error('No canvas')
  return root
}

/** Shows the frames at 100%, as native shows a camera or the web view scrolls, and waits until the page measured what it got before. */
export async function showFrames(peer: NativePeer) {
  const camera = { x: -16, y: -16, scale: 1 }
  const root = await waitFor(canvasRoot)
  if (root.dataset['viewport'] === 'camera') {
    await peer.client.emit('camera.show', {
      camera,
      generation: 1,
      pageScale: 1,
    })
  } else {
    window.scrollTo({ left: camera.x - WORLD.x, top: camera.y - WORLD.y })
  }
  await waitFor(() => expect(peer.last('overlay')).toBeDefined())
  await nextFrame()
  await nextFrame()
}

function worldBox(root: HTMLElement) {
  const world =
    root.querySelector<HTMLElement>('[data-frame-id]')!.parentElement!
  const box = world.getBoundingClientRect()
  return { box, scale: getRenderedScale(world, box) }
}

/** A world point in the client coordinates of the canvas `root`; the world holds the frames' placements. */
export function clientPointIn(root: HTMLElement, { x, y }: Point): Point {
  const { box, scale } = worldBox(root)
  return { x: box.left + x * scale, y: box.top + y * scale }
}

/** A client point of the canvas `root` in world coordinates. */
export function worldPointIn(root: HTMLElement, { x, y }: Point): Point {
  const { box, scale } = worldBox(root)
  return { x: (x - box.left) / scale, y: (y - box.top) / scale }
}

/** Selects `nodeIds` and waits for their rects in the primary frame. */
export async function selectedRects<const T extends readonly string[]>(
  peer: NativePeer,
  nodeIds: T,
) {
  await peer.client.emit('selection.set', { nodeIds: [...nodeIds] })
  let rects: (Rect | undefined)[] = []
  await waitFor(() => {
    const selected = peer.last('overlay')?.selection ?? []
    rects = nodeIds.map(
      (nodeId) =>
        selected
          .find((entry) => entry.nodeId === nodeId)
          ?.rects.find(({ frameId }) => frameId === 'page-1')?.rect,
    )
    expect(rects.every((rect) => (rect?.height ?? 0) > 0)).toBe(true)
  })
  return rects as { [K in keyof T]: Rect }
}

/** Selects `nodeId` and waits for its rect in the primary frame. */
export async function selectedRect(peer: NativePeer, nodeId: string) {
  const [rect] = await selectedRects(peer, [nodeId])
  return rect
}

export function centerOf({ x, y, width, height }: Rect): Point {
  return { x: x + width / 2, y: y + height / 2 }
}

/** The labels of the last outline snapshot, in order. */
export function outlineLabels(peer: NativePeer) {
  return peer.last('outline.snapshot')?.rows.map((row) => row.label)
}
