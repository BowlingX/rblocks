import * as Y from 'yjs'

import { makeYDoc } from '#yjs'

export function encodeUpdateBase64(update: Uint8Array): string {
  let binary = ''
  for (const byte of update) binary += String.fromCodePoint(byte)
  return btoa(binary)
}

export function encodeBlankDocBase64(type?: string | null): string {
  using ydoc = makeYDoc()
  if (type) {
    ydoc.getMap<unknown>('meta').set('type', type)
  }
  return encodeUpdateBase64(Y.encodeStateAsUpdate(ydoc))
}
