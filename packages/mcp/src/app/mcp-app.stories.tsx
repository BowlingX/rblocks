import type { ComponentProps } from 'react'

import { getRenderedScale } from '@rblocks/core/ui/canvas'
import { VIEWPORT_WIDTHS } from '@rblocks/core/viewport'
import { getCanvasParts } from '@rblocks/fixtures/canvas'
import { frameDocument } from '@rblocks/fixtures/frame'
import { HttpResponse, http } from 'msw/http'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import type { HostContext } from '#app/bridge/host-types.js'

import preview from '#.storybook/preview'
import { decodePng } from '#app/__fixtures__/decode-png.js'
import {
  storyComponentRegistry,
  storyDocument,
} from '#app/__fixtures__/story-document.jsx'
import {
  type StoryHostOptions,
  createStoryHost,
  documentResult,
  errorResult,
  hostOf,
  readyHost,
  refreshResult,
  targetResult,
} from '#app/__fixtures__/story-host.js'
import { componentTarget, documentTarget } from '#app/__fixtures__/targets.js'
import {
  MIN_HEIGHT,
  WIDTH_BUCKET,
  inlineHeight,
} from '#app/views/inline-size.js'
import { MCP_APP_VERIFY_PATH } from '#tools/render/app-options.js'
import { ToolErrorCode } from '#tools/result.js'

import { McpApp } from './mcp-app.js'

const verified = http.get(
  `*${MCP_APP_VERIFY_PATH}`,
  () => new HttpResponse(null, { status: 204 }),
)

const refused = http.get(
  `*${MCP_APP_VERIFY_PATH}`,
  () => new HttpResponse(null, { status: 403 }),
)

interface HostArgs {
  /** How many snapshot reads fail before one succeeds */
  failSnapshots?: number
  /** Code the failing snapshot reads carry, as a real tool failure would */
  failureCode?: ToolErrorCode
  /** 1-based snapshot read that fails, after earlier ones succeeded */
  failSnapshotAt?: number
  /** Name `refresh_render_target` answers with; without one the row reads as gone */
  refreshedName?: string
  /** Whether the snapshot reports the document as no longer in any tree */
  deleted?: boolean
  /** Container dimensions the host advertises */
  containerDimensions?: HostContext['containerDimensions']
}

/** The toolbar plays the host: its locale and theme arrive as host context, as a chat client would send them. */
function toolbarHostContext(
  globals: Record<string, unknown>,
): StoryHostOptions['hostContext'] {
  const theme = globals['theme']
  return {
    locale: String(globals['locale'] ?? 'en'),
    ...(theme === 'light' || theme === 'dark' ? { theme } : {}),
  }
}

/** Without a name the row reads as gone, which sends the app back to a fresh snapshot read. */
function refreshAnswer(refreshedName?: string) {
  if (!refreshedName) return refreshResult(null)
  return refreshResult({
    target: documentTarget({ name: refreshedName }),
    document: storyDocument,
  })
}

function snapshotFails(read: number, args: HostArgs) {
  return read <= (args.failSnapshots ?? 0) || read === args.failSnapshotAt
}

function hostOptions(
  args: HostArgs,
  globals: Record<string, unknown>,
): StoryHostOptions {
  let reads = 0
  return {
    hostContext: {
      ...toolbarHostContext(globals),
      ...(args.containerDimensions && {
        containerDimensions: args.containerDimensions,
      }),
    },
    answer: (name) => {
      if (name === 'refresh_render_target') {
        return refreshAnswer(args.refreshedName)
      }
      if (name !== 'read_render_snapshot') return { content: [] }
      reads += 1
      return snapshotFails(reads, args)
        ? errorResult('The snapshot could not be read.', args.failureCode)
        : documentResult(args.deleted === true)
    },
  }
}

function zoomWheel(target: HTMLElement) {
  target.dispatchEvent(
    new WheelEvent('wheel', {
      deltaY: -80,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    }),
  )
}

async function expectReportedSize(
  canvasElement: HTMLElement,
  frame: Document,
  host: Awaited<ReturnType<typeof readyHost>>,
) {
  const { root } = getCanvasParts(canvasElement)
  const inline = root.parentElement!
  const topbar = canvasElement.querySelector('header')!
  const page = frame.body.firstElementChild!
  await waitFor(() => {
    const width = Math.round(inline.clientWidth / WIDTH_BUCKET) * WIDTH_BUCKET
    expect(host.sizes.at(-1)).toEqual({
      width: inline.clientWidth,
      height: inlineHeight(width, page.clientHeight, {
        toolbarHeight: topbar.clientHeight,
        pageWidth: VIEWPORT_WIDTHS.desktop,
      }),
    })
  })
}

const EDITOR_PREVIEW = '/editor#/documents/r1/preview?v=v1'

/**
 * The preview app driven by a real MCP Apps host: the SDK's `AppBridge` on
 * an in-memory transport plays the chat client, so the handshake, the nonce
 * check and every notification run exactly as they do in production.
 */
const meta = preview.meta({
  title: 'App/McpApp',
  parameters: { layout: 'fullscreen' },
  args: {} as HostArgs,
  loaders: [
    async ({ args, globals }) => ({
      host: await createStoryHost(hostOptions(args as HostArgs, globals)),
    }),
  ],
  beforeEach: ({ msw, loaded }) => {
    msw.use(verified)
    return () => hostOf(loaded).close()
  },
  render: (_, { loaded }) => {
    const host = hostOf(loaded)
    return (
      <McpApp
        key={host.id}
        transport={host.appTransport}
        registry={() => storyComponentRegistry}
        editorUrl="/editor"
      />
    )
  },
})

/** A screenshot_preview target lays the page out at its viewport and, once rendered, sends it back to the server as a PNG. */
export const CapturesScreenshot = meta.story({
  play: async ({ canvasElement, loaded }) => {
    const host = await readyHost(loaded)
    await host.sendToolResult(
      targetResult(
        componentTarget({ capture: { id: 'c1', viewport: 'mobile' } }),
      ),
    )
    await frameDocument(canvasElement, 'Preview banner')
    const { image } = await waitFor(() => {
      const args = host.toolArguments.get('submit_preview_screenshot')
      expect(args).toMatchObject({
        captureId: 'c1',
        image: { mimeType: 'image/png', width: 375 },
      })
      return args as { image: { data: string; height: number } }
    })
    const bitmap = await decodePng(image.data)
    expect([bitmap.width, bitmap.height]).toEqual([375, image.height])
    const first = host.toolCalls.find((name) =>
      ['claim_preview_screenshot', 'read_render_snapshot'].includes(name),
    )
    expect(first).toBe('claim_preview_screenshot')
  },
})

/** A capture whose preview cannot render reports why, which ends the screenshot reader's wait. */
export const ReportsFailedCapture = meta.story({
  args: { failSnapshots: 1 },
  play: async ({ loaded }) => {
    const host = await readyHost(loaded)
    await host.sendToolResult(
      targetResult(
        componentTarget({ capture: { id: 'c2', viewport: 'desktop' } }),
      ),
    )
    await waitFor(() =>
      expect(host.toolArguments.get('submit_preview_screenshot')).toEqual({
        captureId: 'c2',
        error: 'The snapshot could not be read.',
      }),
    )
  },
})

/** A component target renders fitted to the width; the host is told the frame height. */
export const Inline = meta.story({
  play: async ({ canvasElement, loaded }) => {
    const host = await readyHost(loaded)
    await host.sendToolResult(targetResult())
    const frame = await frameDocument(canvasElement, 'Preview banner')
    const canvas = within(canvasElement)
    expect(canvas.getByText('Banner')).toBeVisible()
    expect(canvas.getByRole('button', { name: 'Fit to view' })).toBeVisible()
    expect(canvas.queryByRole('button', { name: 'Open in editor' })).toBeNull()

    await expectReportedSize(canvasElement, frame, host)

    const { root, content } = getCanvasParts(canvasElement)
    await waitFor(() => expect(getRenderedScale(content)).toBeCloseTo(1, 2))
    zoomWheel(root)
    await waitFor(() => expect(getRenderedScale(content)).toBeGreaterThan(1))
    const reset = canvas.getByRole('button', { name: 'Reset view' })
    await userEvent.tab()
    expect(reset).toHaveFocus()
    await waitFor(() => {
      expect(reset).toHaveAttribute('data-popup-open')
      expect(document.body.textContent).toContain('Reset view')
    })
    await userEvent.click(reset)
    await waitFor(() => expect(getRenderedScale(content)).toBeCloseTo(1, 2))
  },
})

/** A host that echoes the frame it granted back as a cap must not pin the preview to it. */
export const CappedHost = meta.story({
  args: { containerDimensions: { maxHeight: 200, maxWidth: 734 } },
  play: async ({ canvasElement, loaded }) => {
    const host = await readyHost(loaded)
    await host.sendToolResult(targetResult())
    const frame = await frameDocument(canvasElement, 'Preview banner')
    await waitFor(() => expect(host.sizes.at(-1)!.height).toBeGreaterThan(200))
    await expectReportedSize(canvasElement, frame, host)
  },
})

/** Documents carry an editor deep link; the button hands it to the host. */
export const OpensEditor = meta.story({
  play: async ({ canvasElement, loaded }) => {
    const host = await readyHost(loaded)
    await host.sendToolResult(
      targetResult(documentTarget({ editorUrl: EDITOR_PREVIEW })),
    )
    await frameDocument(canvasElement, 'Preview banner')
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Open in editor' }),
    )
    await waitFor(() => expect(host.links).toEqual([EDITOR_PREVIEW]))
  },
})

/** The host grants fullscreen; the page moves into the editor's preview frame and back. */
export const Fullscreen = meta.story({
  play: async ({ canvasElement, loaded }) => {
    const host = await readyHost(loaded)
    await host.sendToolResult(targetResult())
    await frameDocument(canvasElement, 'Preview banner')
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Fullscreen' }))
    const exit = await canvas.findByRole('button', { name: 'Exit fullscreen' })
    expect(host.displayModes).toEqual(['fullscreen'])
    await frameDocument(canvasElement, 'Preview banner')
    await userEvent.click(exit)
    await canvas.findByRole('button', { name: 'Fullscreen' })
    expect(host.displayModes).toEqual(['fullscreen', 'inline'])
  },
})

async function alertAfterTarget(
  canvasElement: HTMLElement,
  loaded: Record<string, unknown>,
) {
  const host = await readyHost(loaded)
  await host.sendToolResult(targetResult())
  return { host, alert: await within(canvasElement).findByRole('alert') }
}

/** A failed tool call shows its message instead of a preview. */
export const ToolError = meta.story({
  play: async ({ canvasElement, loaded }) => {
    const host = await readyHost(loaded)
    await host.sendToolResult(errorResult('The document is gone.'))
    const alert = await within(canvasElement).findByRole('alert')
    expect(alert).toHaveTextContent('The document is gone.')
  },
})

/** A snapshot the server cannot deliver offers a retry, which reads it again; the click is native, since a suspended re-read inside an `act` scope never flushes. */
export const SnapshotErrorThenRetry = meta.story({
  args: { failSnapshots: 1 },
  play: async ({ canvasElement, loaded }) => {
    const { host, alert } = await alertAfterTarget(canvasElement, loaded)
    expect(alert).toHaveTextContent('The snapshot could not be read.')
    within(canvasElement).getByRole('button', { name: 'Retry' }).click()
    await frameDocument(canvasElement, 'Preview banner')
    expect(
      host.toolCalls.filter((name) => name === 'read_render_snapshot'),
    ).toHaveLength(2)
  },
})

/** A parent whose nonce the app origin rejects never gets a snapshot. */
export const Unverified = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(refused)
  },
  play: async ({ canvasElement, loaded }) => {
    const host = await readyHost(loaded)
    const alert = await within(canvasElement).findByRole('alert')
    expect(alert).toHaveTextContent('only works inside an MCP client')
    await host.sendToolResult(targetResult())
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(host.toolCalls).toEqual(['preview_nonce'])
  },
})

/** Connected, verified, and still waiting for the first tool result. */
export const Waiting = meta.story({
  play: async ({ canvasElement, loaded }) => {
    const host = await readyHost(loaded)
    await within(canvasElement).findByText('Waiting for something to preview.')
    await waitFor(() => expect(host.sizes.at(-1)?.height).toBe(MIN_HEIGHT))
  },
})

/** Refresh re-resolves the row and applies the new content in one round trip, without remounting the frame. */
export const RefreshesTarget = meta.story({
  args: { refreshedName: 'About us' },
  play: async ({ canvasElement, loaded }) => {
    const host = await readyHost(loaded)
    await host.sendToolResult(targetResult(documentTarget()))
    await frameDocument(canvasElement, 'Preview banner')
    const canvas = within(canvasElement)
    const frame = canvasElement.querySelector('iframe')
    await userEvent.click(
      canvas.getByRole('button', { name: 'Refresh preview' }),
    )
    await canvas.findByText('About us')
    expect(host.toolCalls).toContain('refresh_render_target')
    expect(
      host.toolCalls.filter((name) => name === 'read_render_snapshot'),
    ).toHaveLength(1)
    expect(canvasElement.querySelector('iframe')).toBe(frame)
  },
})

/** A document that is no longer in any tree still renders, badged as deleted. */
export const DeletedDocument = meta.story({
  args: { deleted: true },
  play: async ({ canvasElement, loaded }) => {
    const host = await readyHost(loaded)
    await host.sendToolResult(targetResult(documentTarget()))
    await frameDocument(canvasElement, 'Preview banner')
    await within(canvasElement).findByText('Deleted')
  },
})

/** A coded failure is shown in the viewer's language; the server's English prose stays for the model. */
export const LocalizedToolError = meta.story({
  globals: { locale: 'de' },
  args: {
    failSnapshots: Number.POSITIVE_INFINITY,
    failureCode: ToolErrorCode.NothingPublished,
  },
  play: async ({ canvasElement, loaded }) => {
    const { alert } = await alertAfterTarget(canvasElement, loaded)
    expect(alert).toHaveTextContent(
      'Für dieses Dokument ist noch nichts veröffentlicht.',
    )
    expect(alert).not.toHaveTextContent('Nothing is published')
  },
})

/** After an error interlude the canvas re-asserts its height; the state box's frame must not stick. */
export const ResizesBackAfterError = meta.story({
  args: { failSnapshotAt: 2 },
  play: async ({ canvasElement, loaded }) => {
    const host = await readyHost(loaded)
    await host.sendToolResult(targetResult(documentTarget()))
    const frame = await frameDocument(canvasElement, 'Preview banner')
    const canvas = within(canvasElement)
    await expectReportedSize(canvasElement, frame, host)
    const canvasHeight = host.sizes.at(-1)!.height

    await userEvent.click(
      canvas.getByRole('button', { name: 'Refresh preview' }),
    )
    await canvas.findByRole('alert')
    await waitFor(() =>
      expect(host.sizes.at(-1)!.height).not.toBe(canvasHeight),
    )

    canvas.getByRole('button', { name: 'Retry' }).click()
    await frameDocument(canvasElement, 'Preview banner')
    await waitFor(() => expect(host.sizes.at(-1)!.height).toBe(canvasHeight))
  },
})

let bannerCrashes = false
const StoryBanner = storyComponentRegistry.banner.component

function CrashingBanner(props: ComponentProps<typeof StoryBanner>) {
  if (bannerCrashes) throw new Error('banner crashed')
  return <StoryBanner {...props} />
}

const crashingRegistry: typeof storyComponentRegistry = {
  ...storyComponentRegistry,
  banner: { ...storyComponentRegistry.banner, component: CrashingBanner },
}

/** A component that throws while rendering shows the failure; the next tool result renders again. */
export const RecoversFromRenderCrash = meta.story({
  beforeEach: () => {
    bannerCrashes = true
  },
  render: (_, { loaded }) => {
    const host = hostOf(loaded)
    return (
      <McpApp
        key={host.id}
        transport={host.appTransport}
        registry={crashingRegistry}
        editorUrl="/editor"
      />
    )
  },
  play: async ({ canvasElement, loaded }) => {
    const { host, alert } = await alertAfterTarget(canvasElement, loaded)
    expect(alert).toHaveTextContent('The preview failed to render.')

    bannerCrashes = false
    await host.sendToolResult(targetResult())
    await frameDocument(canvasElement, 'Preview banner')
  },
})
