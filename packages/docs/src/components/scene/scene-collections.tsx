'use client'

import { type ComponentPropsWithRef, useEffect } from 'react'

import { gql, type TypedDocumentNode } from '@apollo/client'
import { useApolloClient } from '@apollo/client/react'
import { CollectionsView } from '@rblocks/core/cms/collections'
import { itemTitle } from '@rblocks/core/internal/cms/collections/item-title.js'

import { BlogApp } from './blog-app'
import {
  collectionOperations,
  draftPost,
  blogCollections,
  publishedTitle,
  posts,
} from './collections-content'
import { ScenePane } from './scene-app'
import { useFramePosition } from './scene-frame'
import { typedText, useTypedInput } from './use-typed-input'

const collections = Object.values(blogCollections)

const TITLE = itemTitle(posts, draftPost)
const ADDED_TITLE = publishedTitle.slice(TITLE.length)

const OPENED = 0.15
const TYPED_FROM = 0.3
const TYPED_TO = 0.65
const SAVED = 0.75
const LIVE = 0.9

const EDITS_LAYER = 'scene-edits'

const StoredPostFragment: TypedDocumentNode<{
  __typename: 'CollectionItem'
  status: string
  pendingOperation: string | null
  draftData: unknown
}> = gql`
  fragment StoredPost on CollectionItem {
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

function useSavedPost() {
  const { cache } = useApolloClient()
  const saved = useFramePosition(isSaved)
  const live = useFramePosition(isLive)
  useEffect(() => {
    if (!saved) return
    cache.recordOptimisticTransaction((layer) => {
      layer.writeFragment({
        id: cache.identify(draftPost),
        fragment: StoredPostFragment,
        data: {
          __typename: 'CollectionItem',
          status: live ? 'published' : 'draft',
          pendingOperation: live ? null : 'publish_content',
          draftData: { ...draftPost.draftData, title: publishedTitle },
        },
      })
    }, EDITS_LAYER)
    return () => cache.removeOptimistic(EDITS_LAYER)
  }, [cache, saved, live])
}

/** Edits the post next to the view, which does not render again for each letter. */
function PostEdits() {
  useSavedPost()
  useTypedInput('title', useFramePosition(typedTitle), useFramePosition(isOpen))
  return null
}

function CollectionsScene() {
  const open = useFramePosition(isOpen)
  return (
    <ScenePane>
      <CollectionsView
        collections={collections}
        collection={posts}
        itemId={open ? draftPost.rowId : null}
        renderCollectionLink={renderCollectionLink}
        onOpenItem={noop}
        trash={false}
        onTrashChange={noop}
      />
    </ScenePane>
  )
}

/** The posts of the blog as a collection; one is opened, edited and published up to the position the homepage asks for. */
export function SceneCollections() {
  return (
    <BlogApp assets operations={collectionOperations}>
      <CollectionsScene />
      <PostEdits />
    </BlogApp>
  )
}
