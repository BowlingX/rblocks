import type { StaticDocument } from '@rblocks/core/cms/static'

import { createPageDocument } from '@rblocks/core/cms/document.js'
import {
  REFERENCE_KINDS,
  type ReferenceKind,
  serializeDocument,
} from '@rblocks/core/cms/static/serialize.js'
import { makeYDoc } from '@rblocks/core/yjs'
import * as Y from 'yjs'

import type { ReferenceKind as DbReferenceKind } from '#gql-types.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu

type SameKinds<A, B> = [A] extends [B] ? ([B] extends [A] ? A : never) : never

interface SerializedRefs {
  /** Resolves to never[] when core and the reference_kind enum drift apart. */
  kinds: SameKinds<ReferenceKind, DbReferenceKind>[]
  ids: string[]
}

interface SerializedResult {
  staticDoc: StaticDocument
  refs: SerializedRefs
  metadata: Record<string, unknown>
}

function collectRefs(doc: ReturnType<typeof createPageDocument>) {
  const refs: SerializedRefs = { kinds: [], ids: [] }
  for (const kind of REFERENCE_KINDS) {
    for (const id of doc.references.ids(kind)) {
      if (!UUID.test(id)) continue
      refs.kinds.push(kind)
      refs.ids.push(id)
    }
  }
  return refs
}

export function serializeFromBinary(binary: Buffer): SerializedResult {
  using ydoc = makeYDoc()
  Y.applyUpdate(ydoc, new Uint8Array(binary))
  const doc = createPageDocument({ ydoc, registry: {} })

  const metadata = doc.getMeta().toJSON() as Record<string, unknown>

  return {
    staticDoc: serializeDocument(doc),
    refs: collectRefs(doc),
    metadata,
  }
}

/**
 * Load `binary` into a GC-enabled Y.Doc and re-encode it. Used at publish
 * time to compact history snapshots so deleted items are dropped.
 */
export function compactYjsBinary(binary: Buffer): Buffer {
  using ydoc = makeYDoc({ gc: true })
  Y.applyUpdate(ydoc, new Uint8Array(binary))
  return Buffer.from(Y.encodeStateAsUpdate(ydoc))
}
