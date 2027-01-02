import { createElement, type PropsWithChildren } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import * as Y from 'yjs'

import { ASSET_NODE_NAME } from '#tiptap/extensions'

export function appendParagraph(fragment: Y.XmlFragment, text: string) {
  const paragraph = new Y.XmlElement('paragraph')
  const content = new Y.XmlText()
  content.insert(0, text)
  paragraph.insert(0, [content])
  fragment.push([paragraph])
  return content
}

/** A Y.Doc holding one `field` fragment with a single paragraph of `text`. */
export function createRichTextFragment(text = 'Hello world') {
  const ydoc = new Y.Doc()
  const fragment = ydoc.getXmlFragment('field')
  const content = appendParagraph(fragment, text)
  return { ydoc, fragment, content }
}

/** A position in a text or an empty block as a remote caret shares it. */
export const sharedPosition = (
  type: Y.XmlText | Y.XmlElement,
  index: number,
  assoc = 0,
) =>
  Y.relativePositionToJSON(
    Y.createRelativePositionFromTypeIndex(type, index, assoc),
  )

export function fakeAwareness<TState>(states: Map<number, TState>) {
  return {
    setLocalStateField: () => {},
    getLocalState: () => null,
    getStates: () => states,
    on: () => {},
    off: () => {},
  }
}

export function roomWrapper(awareness: unknown) {
  const provider = { awareness } as unknown as HocuspocusProvider
  return ({ children }: PropsWithChildren) =>
    createElement(HocuspocusRoomContext, { value: { provider } }, children)
}

type AssetNodeAttrValues = Record<string, string | Record<string, unknown>>

export function appendAssetNode(
  fragment: Y.XmlFragment,
  attrs: AssetNodeAttrValues = {},
) {
  const asset = new Y.XmlElement<AssetNodeAttrValues>(ASSET_NODE_NAME)
  const entries = Object.entries({ id: 'asset-1', kind: 'image', ...attrs })
  for (const [key, value] of entries) asset.setAttribute(key, value)
  fragment.push([asset as Y.XmlElement])
}
