import * as Y from 'yjs'

import { Ytree } from '../ytree.js'

export function createPeer(clientId: number) {
  const doc = new Y.Doc()
  doc.clientID = clientId
  const structure = doc.getMap<Y.Map<string>>('structure')
  const values = doc.getMap<{ name: string } | null>('values')
  const tree = new Ytree(structure, values)
  return { doc, structure, values, tree }
}

/** Exchanges updates in rounds, so writes made while applying one reach every doc too. */
export function sync(...docs: Y.Doc[]) {
  for (let round = 0; round < 3; round++) {
    for (const from of docs) {
      for (const to of docs) {
        if (from === to) continue
        Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)))
      }
    }
  }
}
