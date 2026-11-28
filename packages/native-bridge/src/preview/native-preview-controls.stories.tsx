import { useState } from 'react'

import type { PreviewDocumentInfo, PreviewStatus } from '@rblocks/core/preview'

import {
  PreviewDocument,
  PreviewProvider,
} from '@rblocks/core/internal/preview/client/document.jsx'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import type { PreviewSelection } from '#protocol'

import preview from '#.storybook/preview'
import { createNativePeer, type NativePeer } from '#__fixtures__/native-peer.js'

import { NativePreviewControls } from './native-preview-controls.js'

const meta = preview.meta({
  title: 'Preview/NativePreviewControls',
  parameters: { layout: 'fullscreen' },
})

const ACTION = '/api/rblocks/preview'
const AUTH_URL = 'https://auth.test/api/auth'

const SALE: PreviewDocumentInfo = {
  documentId: 'd1',
  variantId: 'v2',
  variantName: 'Winter sale',
  variants: [
    { id: 'v1', name: 'Default' },
    { id: 'v2', name: 'Winter sale' },
  ],
}

const ABOUT: PreviewDocumentInfo = {
  documentId: 'd2',
  variantId: 'w1',
  variantName: 'Default',
  variants: [{ id: 'w1', name: 'Default' }],
}

const SESSION: PreviewStatus = {
  context: { at: null, variants: ['v2'] },
  expiresIn: 365 * 24 * 60 * 60,
}

type Answer = (fields: Record<string, string>) => Response

interface Posted {
  url: string
  fields: Record<string, string>
}

let peer: NativePeer | null = null
let posted: Posted[] = []

const current = () => {
  if (!peer) throw new Error('The preview stories need a peer in beforeEach')
  return peer
}

function json(body: object, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

/** Comes back to the story's own page with a fragment, so the iframe does not reload. */
const comesBack =
  (fragment: string): Answer =>
  ({ next }) =>
    json({ next: `${next}#${fragment}` })

/** The page the story shows, as the preview route's `next` names it. */
const shownPage = () => location.pathname + location.search

function fieldsOf(body: BodyInit | null | undefined) {
  if (!(body instanceof FormData)) return {}
  return Object.fromEntries(
    [...body.entries()].map(([name, value]) => [name, String(value)]),
  )
}

/** Answers the preview route and the editor login from `answers` by the posted action, recording what was posted. */
function routed(answers: Record<string, Answer>) {
  return () => {
    peer = createNativePeer()
    posted = []
    const fetched = window.fetch
    window.fetch = async (input, init) => {
      const url = String(input)
      const fields = fieldsOf(init?.body)
      posted.push({ url, fields })
      const answer =
        answers[url.startsWith(AUTH_URL) ? 'token' : fields['action']!]
      return answer ? answer(fields) : json({}, 500)
    }
    return () => {
      window.fetch = fetched
      history.replaceState(null, '', shownPage())
    }
  }
}

function postedAction(action: string) {
  return posted.find(({ fields }) => fields['action'] === action)?.fields
}

/** Waits until the page reported its settings, then returns the peer. */
async function reported() {
  const peer = current()
  await waitFor(() => expect(peer.last('preview.state')).toBeDefined())
  return peer
}

function apply(selection: PreviewSelection) {
  return current().client.request('preview.apply', { selection })
}

const pages = [SALE, ABOUT, null]

function Site() {
  const [page, setPage] = useState(0)
  const document = pages[page % pages.length]
  return (
    <PreviewProvider>
      {document ? <PreviewDocument document={document} /> : null}
      <button type="button" onClick={() => setPage((shown) => shown + 1)}>
        Next page
      </button>
      <NativePreviewControls
        action={ACTION}
        authUrl={AUTH_URL}
        session={SESSION}
        transport={current().transport}
      />
    </PreviewProvider>
  )
}

/** Says hello as the preview surface and reports the rendered document's settings: its pinned variant, then another page's automatic selection with the first page's pin as another document's, then a page without a document. */
export const Reported = meta.story({
  beforeEach: routed({}),
  render: () => <Site />,
  play: async ({ canvasElement }) => {
    const peer = current()
    await waitFor(() =>
      expect(peer.last('preview.state')).toEqual({
        settings: {
          document: SALE,
          selection: { mode: 'variant', variant: 'v2' },
          otherPins: false,
        },
        ended: false,
      }),
    )
    expect(peer.last('hello')).toMatchObject({ surface: 'preview' })
    expect(peer.last('hello')?.capabilities).not.toContain('navigation')

    const next = within(canvasElement).getByRole('button', {
      name: 'Next page',
    })
    await userEvent.click(next)
    await waitFor(() =>
      expect(peer.last('preview.state')?.settings).toEqual({
        document: ABOUT,
        selection: { mode: 'automatic' },
        otherPins: true,
      }),
    )
    await userEvent.click(next)
    await waitFor(() =>
      expect(peer.last('preview.state')?.settings?.document).toBeNull(),
    )
  },
})

/** Applies native's selection with the rendered document and the page it shows, then reloads the page the route answers. */
export const Applied = meta.story({
  beforeEach: routed({ settings: comesBack('applied') }),
  render: () => <Site />,
  play: async () => {
    await reported()
    const at = '2026-12-24T18:00:00+01:00'
    expect(await apply({ mode: 'date', at })).toEqual({})
    expect(postedAction('settings')).toEqual({
      action: 'settings',
      mode: 'date',
      at,
      documentId: 'd1',
      variant: '',
      next: shownPage(),
    })
    expect(location.hash).toBe('#applied')
  },
})

/** Exits draft preview and reloads the page the route answers. */
export const Exited = meta.story({
  beforeEach: routed({ exit: comesBack('exited') }),
  render: () => <Site />,
  play: async () => {
    const peer = await reported()
    expect(await peer.client.request('preview.exit', {})).toEqual({})
    expect(postedAction('exit')).toEqual({ action: 'exit', next: shownPage() })
    expect(location.hash).toBe('#exited')
  },
})

/** A session the editor's login no longer renews rejects Apply and ends preview. */
export const Refused = meta.story({
  beforeEach: routed({
    settings: () => json({}, 401),
    token: () => json({}, 401),
    exit: () => json({ next: '/' }),
  }),
  render: () => <Site />,
  play: async () => {
    const peer = await reported()
    await expect(
      apply({ mode: 'variant', variant: 'v1' }),
    ).rejects.toMatchObject({ code: 'rejected' })
    await waitFor(() =>
      expect(peer.last('preview.state')).toEqual({
        settings: null,
        ended: true,
      }),
    )
    expect(postedAction('exit')).toBeDefined()
    expect(location.hash).toBe('')
  },
})

/** A route that fails answers Apply and Exit as internal and keeps preview. */
export const Failed = meta.story({
  beforeEach: routed({}),
  render: () => <Site />,
  play: async () => {
    const peer = await reported()
    await expect(apply({ mode: 'automatic' })).rejects.toMatchObject({
      code: 'internal',
    })
    await expect(peer.client.request('preview.exit', {})).rejects.toMatchObject(
      { code: 'internal' },
    )
    expect(peer.last('preview.state')?.ended).toBe(false)
  },
})
