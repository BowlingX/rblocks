import type { EnvelopeFrom } from './envelope.js'

import { assetsNativeMessages } from './assets.js'
import { canvasNativeMessages, canvasPageMessages } from './canvas.js'
import {
  type Catalog,
  combineCatalogs,
  type EventType,
  type PayloadInput,
  type RequestType,
} from './catalog.js'
import { collectionsNativeMessages } from './collections.js'
import { colorsNativeMessages, colorsPageMessages } from './colors.js'
import { componentsNativeMessages } from './components.js'
import { csvNativeMessages } from './csv.js'
import { documentNativeMessages, documentPageMessages } from './document.js'
import { handshakeNativeMessages, handshakePageMessages } from './handshake.js'
import { inspectorNativeMessages, inspectorPageMessages } from './inspector.js'
import { lookupNativeMessages } from './lookups.js'
import {
  navigationNativeMessages,
  navigationPageMessages,
} from './navigation.js'
import { nodeNativeMessages } from './nodes.js'
import { outlineNativeMessages, outlinePageMessages } from './outline.js'
import { overlayPageMessages } from './overlay.js'
import { presencePageMessages } from './presence.js'
import { previewNativeMessages, previewPageMessages } from './preview.js'
import { richtextNativeMessages, richtextPageMessages } from './richtext.js'
import { selectionNativeMessages, selectionPageMessages } from './selection.js'
import { sessionPageMessages } from './session.js'
import { siteNativeMessages, sitePageMessages } from './site.js'

/** What the page sends to native. */
export const pageMessages = combineCatalogs(
  handshakePageMessages,
  navigationPageMessages,
  documentPageMessages,
  canvasPageMessages,
  overlayPageMessages,
  selectionPageMessages,
  outlinePageMessages,
  inspectorPageMessages,
  colorsPageMessages,
  richtextPageMessages,
  presencePageMessages,
  sessionPageMessages,
  sitePageMessages,
  previewPageMessages,
)

/** What native sends to the page. */
export const nativeMessages = combineCatalogs(
  handshakeNativeMessages,
  navigationNativeMessages,
  documentNativeMessages,
  canvasNativeMessages,
  selectionNativeMessages,
  nodeNativeMessages,
  outlineNativeMessages,
  inspectorNativeMessages,
  lookupNativeMessages,
  colorsNativeMessages,
  richtextNativeMessages,
  assetsNativeMessages,
  siteNativeMessages,
  componentsNativeMessages,
  collectionsNativeMessages,
  csvNativeMessages,
  previewNativeMessages,
)

export type PageMessages = typeof pageMessages
export type NativeMessages = typeof nativeMessages
export type Messages = PageMessages & NativeMessages
export type MessageType = keyof Messages

export type PageEnvelope = EnvelopeFrom<PageMessages, NativeMessages>
export type NativeEnvelope = EnvelopeFrom<NativeMessages, PageMessages>

type EventMessage<C extends Catalog, T extends EventType<C>> = {
  kind: 'event'
  type: T
  payload: PayloadInput<C, T>
}

type RequestMessage<C extends Catalog, T extends RequestType<C>> = {
  kind: 'request'
  type: T
  id: string
  payload: PayloadInput<C, T>
}

/** The envelope of an event, or of a request with the id its reply repeats. */
export function message<
  C extends Catalog = Messages,
  T extends EventType<C> = EventType<C>,
>(type: T, payload: PayloadInput<C, T>): EventMessage<C, T>
export function message<
  C extends Catalog = Messages,
  T extends RequestType<C> = RequestType<C>,
>(type: T, payload: PayloadInput<C, T>, id: string): RequestMessage<C, T>
export function message(type: string, payload: unknown, id?: string) {
  return id === undefined
    ? { kind: 'event', type, payload }
    : { kind: 'request', type, id, payload }
}
