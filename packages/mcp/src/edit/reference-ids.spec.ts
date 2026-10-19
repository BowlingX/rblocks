import { asset, link } from '@rblocks/core/fields'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { ComponentDescriptor } from '#registry/project-schema.js'

import { collectReferenceFields } from '#registry/reference-fields.js'

import type { EditOp } from './ops.js'

import {
  PAGE_ROW,
  READY_IMAGE,
  READY_VIDEO,
} from './__fixtures__/resolutions.js'
import { fieldWritesOf, referenceIdsOf } from './reference-ids.js'

const IMAGE_ID = READY_IMAGE.id
const VIDEO_ID = READY_VIDEO.id

const hero: ComponentDescriptor = {
  type: 'hero',
  propsSchema: {},
  slots: [],
  externalFields: [],
  richText: [],
  references: collectReferenceFields(
    z.object({
      image: asset(),
      gallery: asset({ multiple: true }),
      cta: link(),
      block: z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('photo'), media: asset() }),
        z.object({ kind: z.literal('page'), media: link() }),
      ]),
    }),
  ),
}

const page = {
  references: collectReferenceFields(
    z.object({ ogImageUrl: asset(), related: link() }),
  ),
}

const idsOf = (
  ops: EditOp[],
  components: ComponentDescriptor[],
  documentTypes: (typeof page)[],
) => referenceIdsOf(fieldWritesOf(ops, components, documentTypes))

describe('referenceIdsOf', () => {
  const ops: EditOp[] = [
    {
      op: 'add_component',
      parent: 'root',
      type: 'hero',
      props: { image: IMAGE_ID, cta: PAGE_ROW },
    },
    {
      op: 'set_props',
      node: 'node-1',
      patch: { gallery: [VIDEO_ID, { id: IMAGE_ID }] },
    },
    { op: 'delete', node: 'node-2' },
  ]

  it('collects the ids of both kinds across a batch', () => {
    expect(idsOf(ops, [hero], [])).toEqual({
      assets: new Set([IMAGE_ID, VIDEO_ID]),
      links: new Set([PAGE_ROW]),
      items: new Map(),
    })
  })

  it('collects an id whose union branch only the open node decides as both kinds', () => {
    expect(
      idsOf(
        [
          {
            op: 'set_props',
            node: 'node-1',
            patch: { 'block.media': IMAGE_ID },
          },
        ],
        [hero],
        [],
      ),
    ).toMatchObject({ assets: new Set([IMAGE_ID]), links: new Set([IMAGE_ID]) })
  })

  it('collects nothing for a component that declares no references', () => {
    expect(idsOf(ops, [{ ...hero, references: [] }], [])).toEqual({
      assets: new Set(),
      links: new Set(),
      items: new Map(),
    })
  })

  it('collects the ids a set_document_meta patch names against every document type', () => {
    expect(
      idsOf(
        [
          {
            op: 'set_document_meta',
            patch: { ogImageUrl: IMAGE_ID, related: PAGE_ROW },
          },
        ],
        [],
        [page],
      ),
    ).toMatchObject({ assets: new Set([IMAGE_ID]), links: new Set([PAGE_ROW]) })
  })
})
