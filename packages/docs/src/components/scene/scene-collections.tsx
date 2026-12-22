'use client'

import { type ComponentPropsWithRef, useEffect } from 'react'

import { gql, type TypedDocumentNode } from '@apollo/client'
import { useApolloClient } from '@apollo/client/react'
import { CollectionsView } from '@rblocks/core/cms/collections'
import { itemTitle } from '@rblocks/core/internal/cms/collections/item-title.js'

import {
  collectionOperations,
  draftTalk,
  eventCollections,
  publishedTitle,
  talks,
} from './collections-content'
import { EventApp } from './event-app'
import { ScenePane } from './scene-app'
import { useFramePosition } from './scene-frame'
import { typedText, useTypedInput } from './use-typed-input'

const collections = Object.values(eventCollections)

const TITLE = itemTitle(talks, draftTalk)
const ADDED_TITLE = publishedTitle.slice(TITLE.length)

const OPENED = 0.15
const TYPED_FROM = 0.3
const TYPED_TO = 0.65
const SAVED = 0.75
const LIVE = 0.9

const EDITS_LAYER = 'scene-edits'

const StoredTalkFragment: TypedDocumentNode<{
  __typename: 'CollectionItem'
  status: string
  pendingOperation: string | null
  draftData: unknown
}> = gql`
  fragment StoredTalk on CollectionItem {
    status
    pendingOperation
    draftData
  }
`

function noop() {}

const CollectionLink = ({ children, ...props }: ComponentPropsWithRef<'a'>) => (
  <a {...props}>{children}</a>
)

const renderCollectionLink = () => <CollectionLink />

const typedTitle = (position: number) =>
  TITLE + typedText(ADDED_TITLE, position, TYPED_FROM, TYPED_TO)

const isOpen = (position: number) => position >= OPENED && position < SAVED
const isSaved = (position: number) => position >= SAVED
const isLive = (position: number) => position >= LIVE

function useSavedTalk() {
  const { cache } = useApolloClient()
  const saved = useFramePosition(isSaved)
  const live = useFramePosition(isLive)
  useEffect(() => {
    if (!saved) return
    cache.recordOptimisticTransaction((layer) => {
      layer.writeFragment({
        id: cache.identify(draftTalk),
        fragment: StoredTalkFragment,
        data: {
          __typename: 'CollectionItem',
          status: live ? 'published' : 'draft',
          pendingOperation: live ? null : 'publish_content',
          draftData: { ...draftTalk.draftData, title: publishedTitle },
        },
      })
    }, EDITS_LAYER)
    return () => cache.removeOptimistic(EDITS_LAYER)
  }, [cache, saved, live])
}

/** Edits the talk next to the view, which does not render again for each letter. */
function TalkEdits() {
  useSavedTalk()
  useTypedInput('title', useFramePosition(typedTitle), useFramePosition(isOpen))
  return null
}

function CollectionsScene() {
  const open = useFramePosition(isOpen)
  return (
    <ScenePane>
      <CollectionsView
        collections={collections}
        collection={talks}
        itemId={open ? draftTalk.rowId : null}
        renderCollectionLink={renderCollectionLink}
        onOpenItem={noop}
        trash={false}
        onTrashChange={noop}
      />
    </ScenePane>
  )
}

/** The talks of the event as a collection; one is opened, edited and published up to the position the homepage asks for. */
export function SceneCollections() {
  return (
    <EventApp assets operations={collectionOperations}>
      <CollectionsScene />
      <TalkEdits />
    </EventApp>
  )
}
