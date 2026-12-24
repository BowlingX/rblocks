import type { StaticDocument } from '@rblocks/core/cms/static'

import { createPageDocument } from '@rblocks/core/cms/document.js'
import {
  REFERENCE_KINDS,
  type ReferenceKind,
  serializeDocument,
  serializeMetaFields,
} from '@rblocks/core/cms/static/serialize.js'
import { isUuid } from '@rblocks/core/utils/uuid'
import { makeYDoc } from '@rblocks/core/yjs'
import * as Y from 'yjs'

import type { ReferenceKind as DbReferenceKind } from '#gql-types.js'

import { contentHash } from './content-hash.js'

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
      if (!isUuid(id)) continue
      refs.kinds.push(kind)
      refs.ids.push(id)
    }
  }
  return refs
}

export function serializePageDocument(
  doc: ReturnType<typeof createPageDocument>,
): SerializedResult {
  const fields = serializeMetaFields(doc)
  const metadata = {
    ...(doc.getMeta().toJSON() as Record<string, unknown>),
    ...(fields ? { fields } : {}),
  }

  return {
    staticDoc: serializeDocument(doc),
    refs: collectRefs(doc),
    metadata,
  }
}

export function serializeFromBinary(binary: Buffer) {
  using ydoc = makeYDoc()
  Y.applyUpdate(ydoc, new Uint8Array(binary))
  using doc = createPageDocument({ ydoc, registry: {} })
  return serializePageDocument(doc)
}

/** A draft as its variant stores it; the hash tells whether a later save changes anything. */
export function hashedSnapshot(result: SerializedResult) {
  const { staticDoc, metadata } = result
  return { ...result, hash: contentHash({ content: staticDoc, metadata }) }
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
