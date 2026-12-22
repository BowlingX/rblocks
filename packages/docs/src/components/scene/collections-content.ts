import type { WorkspaceConfigValue } from '@rblocks/core/internal/app/workspace-config.jsx'

import {
  asset,
  assetMarker,
  itemReference,
  reference,
} from '@rblocks/core/fields'
import { itemTitle } from '@rblocks/core/internal/cms/collections/item-title.js'
import {
  CollectionCountsQuery,
  CollectionGridItemsQuery,
  CollectionItemQuery,
  ItemReferenceOptionsQuery,
} from '@rblocks/core/internal/cms/collections/operations.js'
import {
  PublishChangedSubscription,
  PublishOperationChangedSubscription,
} from '@rblocks/core/internal/cms/publish/operations.js'
import { ContentCollectionChangedSubscription } from '@rblocks/core/internal/content/collections/operations.js'
import { defineCollection, field } from '@rblocks/core/schema'

import { EVENT_IMAGES } from '../cms-mock/event-assets'
import { mockOperation } from '../cms-mock/mock-operation'

const speakers = defineCollection({
  name: 'speakers',
  label: 'Speakers',
  titleField: 'name',
  publishable: true,
  fields: field.object({ name: field.string({ label: 'Name' }) }),
})

const rooms = defineCollection({
  name: 'rooms',
  label: 'Rooms',
  titleField: 'name',
  fields: field.object({ name: field.string({ label: 'Name' }) }),
})

export const talks = defineCollection({
  name: 'talks',
  label: 'Talks',
  titleField: 'title',
  publishable: true,
  sortable: true,
  fields: field.object({
    title: field.string({ label: 'Title', index: true }),
    image: asset({ label: 'Image', accept: ['image'] }).optional(),
    speaker: reference(speakers, { label: 'Speaker' }),
    starts: field.string({ label: 'Starts' }),
  }),
})

export const eventCollections = { talks, speakers, rooms }

export const eventWorkspace: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
  collections: eventCollections,
}

type EventCollection = keyof typeof eventCollections

const UPDATED_AT = '2026-12-18T10:00:00Z'

function itemRow(
  collection: EventCollection,
  index: number,
  draftData: Record<string, unknown>,
  status: 'draft' | 'published' = 'published',
) {
  const prefix = Object.keys(eventCollections).indexOf(collection) + 1
  return {
    __typename: 'CollectionItem' as const,
    rowId: `4${prefix}000000-0000-7000-8000-${String(index).padStart(12, '0')}`,
    revision: 1,
    status,
    orderIndex: `a${index}`,
    createdAt: UPDATED_AT,
    updatedAt: UPDATED_AT,
    publishedAt: status === 'published' ? UPDATED_AT : null,
    deletedAt: null,
    pendingOperation: null,
    draftData,
  }
}

const speakerRows = [
  'Lena Brandt',
  'Tomasz Wolny',
  'Aiko Mori',
  'Jonas Reuter',
  'Priya Nair',
].map((name, index) => itemRow('speakers', index, { name }))

const roomRows = ['Main hall', 'Workshop room'].map((name, index) =>
  itemRow('rooms', index, { name }),
)

const schedule = [
  { title: 'Forms people finish', starts: '9:30', speaker: 0 },
  { title: 'Tables with a million rows', starts: '10:15', speaker: 1 },
  { title: 'Maps', starts: '11:00', speaker: 2 },
  { title: 'Charts for small screens', starts: '11:45', speaker: 3 },
  { title: 'Lunch in the hall', starts: '12:30', speaker: null },
  { title: 'Build a component', starts: '14:00', speaker: 4 },
]

const DRAFT_INDEX = 2

const talkRows = schedule.map(({ title, starts, speaker }, index) =>
  itemRow(
    'talks',
    index,
    {
      title,
      starts,
      image: assetMarker(EVENT_IMAGES[index]!.id, 'image'),
      speaker:
        speaker === null
          ? null
          : itemReference('speakers', speakerRows[speaker]!.rowId),
    },
    index === DRAFT_INDEX ? 'draft' : 'published',
  ),
)

export const draftTalk = talkRows[DRAFT_INDEX]!

/** The title the draft is published with. */
export const publishedTitle = 'Maps without a map library'

const rows = new Map([
  ['talks', talkRows],
  ['speakers', speakerRows],
  ['rooms', roomRows],
])

const speakerReferences = {
  __typename: 'ContentRefConnection' as const,
  nodes: speakerRows.map((speaker) => ({
    __typename: 'ItemReference' as const,
    rowId: `reference-${speaker.rowId}`,
    item: {
      __typename: 'CollectionItem' as const,
      rowId: speaker.rowId,
      draftTitle: itemTitle(speakers, speaker),
      deletedAt: null,
    },
  })),
}

const rowsOf = (collection: string) => rows.get(collection) ?? []

export const collectionOperations = [
  mockOperation(CollectionCountsQuery, () => ({
    collections: {
      __typename: 'CollectionConnection' as const,
      nodes: [...rows].map(([name, items]) => ({
        __typename: 'Collection' as const,
        rowId: `collection-${name}`,
        name,
        itemCount: items.length,
      })),
    },
  })),
  mockOperation(CollectionGridItemsQuery, ({ collection }) => ({
    collectionItemsList: rowsOf(collection).map((row) =>
      Object.assign({}, row, {
        treePath: [row.rowId],
        references: speakerReferences,
      }),
    ),
  })),
  mockOperation(CollectionItemQuery, ({ rowId }) => ({
    collectionItem:
      [...rows.values()].flat().find((row) => row.rowId === rowId) ?? null,
  })),
  mockOperation(ItemReferenceOptionsQuery, ({ collection }) => ({
    collectionItemsList: rowsOf(collection).map((row) => ({
      __typename: 'CollectionItem' as const,
      rowId: row.rowId,
      status: row.status,
      draftTitle: itemTitle(speakers, row),
    })),
  })),
  mockOperation(PublishChangedSubscription, () => ({ publishChanged: null })),
  mockOperation(PublishOperationChangedSubscription, () => ({
    publishOperationChanged: null,
  })),
  mockOperation(ContentCollectionChangedSubscription, () => ({
    collectionChanged: null,
  })),
]
