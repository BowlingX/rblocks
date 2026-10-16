import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { createYMapProxy } from '../proxy/index.js'
import { sync } from './peers.js'
import {
  config,
  doc,
  fragmentOf,
  fragmentText,
  paragraphs,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('a whole-field write merges with a concurrent edit in another block', () => {
  const ymap = doc.getMap('root')
  const proxy = createYMapProxy<{ content: unknown }>(ymap, config)
  proxy.content = paragraphs('Alpha', 'Beta')

  const remote = new Y.Doc()
  Y.applyUpdate(remote, Y.encodeStateAsUpdate(doc))
  const remoteFragment = remote.getMap('root').get('content') as Y.XmlFragment
  const remoteParagraph = remoteFragment.get(1) as Y.XmlElement
  const remoteText = remoteParagraph.get(0) as Y.XmlText
  remoteText.insert(remoteText.length, '!')
  const caret = Y.createRelativePositionFromTypeIndex(
    remoteText,
    remoteText.length,
  )

  proxy.content = paragraphs('Changed', 'Beta')

  sync(doc, remote)

  expect(fragmentText(fragmentOf(proxy.content))).toBe('ChangedBeta!')
  expect(fragmentText(remoteFragment)).toBe('ChangedBeta!')
  const resolved = Y.createAbsolutePositionFromRelativePosition(caret, remote)
  expect(resolved).not.toBeNull()
  expect(resolved!.type).toBe(remoteText)
})
