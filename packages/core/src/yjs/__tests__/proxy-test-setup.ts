import { getSchema } from '@tiptap/core'
import { StarterKit } from '@tiptap/starter-kit'
import { beforeEach } from 'vitest'
import * as Y from 'yjs'

import {
  type ProxyConfig,
  type YArrayProxy,
  createYMapProxy,
} from '../proxy.js'

export const pmSchema = getSchema([StarterKit.configure({ undoRedo: false })])

export let doc: Y.Doc
export let config: ProxyConfig

export function setupProxyTests() {
  beforeEach(() => {
    doc = new Y.Doc()
    config = { doc }
  })
}

export function createArrayProxy<T>(initialValues: T[] = []): YArrayProxy<T> {
  const ymap = doc.getMap('wrapper')
  const arr = Y.Array.from(initialValues as Y.ContentType[])
  ymap.set('arr', arr)
  const proxy = createYMapProxy<{ arr: YArrayProxy<T> }>(ymap, config)
  return proxy.arr
}

export function getUnderlyingArray(): Y.Array<unknown> {
  const ymap = doc.getMap('wrapper')
  return ymap.get('arr') as Y.Array<unknown>
}
