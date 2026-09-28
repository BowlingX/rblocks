import * as Y from 'yjs'

import { makeYDoc } from '#yjs'

export function encodeUpdateBase64(update: Uint8Array) {
  let binary = ''
  for (const byte of update) binary += String.fromCodePoint(byte)
  return btoa(binary)
}

export function decodeUpdateBase64(encoded: string) {
  return Uint8Array.from(atob(encoded), (char) => char.codePointAt(0)!)
}

export function encodeBlankDocBase64(type?: string | null) {
  using ydoc = makeYDoc()
  if (type) {
    ydoc.getMap<unknown>('meta').set('type', type)
  }
  return encodeUpdateBase64(Y.encodeStateAsUpdate(ydoc))
}
