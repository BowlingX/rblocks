import { createElement, type PropsWithChildren } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import * as Y from 'yjs'

import { ASSET_NODE_NAME } from '#tiptap/extensions'

/** A Y.Doc holding one `field` fragment with a single paragraph of `text`. */
export function createRichTextFragment(text = 'Hello world') {
  const ydoc = new Y.Doc()
  const fragment = ydoc.getXmlFragment('field')
  const paragraph = new Y.XmlElement('paragraph')
  const content = new Y.XmlText()
  content.insert(0, text)
  paragraph.insert(0, [content])
  fragment.push([paragraph])
  return { ydoc, fragment, content }
}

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
    createElement(
      HocuspocusRoomContext.Provider,
      { value: { provider } },
      children,
    )
}

export function appendAssetNode(fragment: Y.XmlFragment, id = 'asset-1') {
  const asset = new Y.XmlElement(ASSET_NODE_NAME)
  asset.setAttribute('id', id)
  asset.setAttribute('kind', 'image')
  fragment.push([asset])
}
