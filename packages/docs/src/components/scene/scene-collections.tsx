'use client'

import { type ComponentPropsWithRef, useEffect } from 'react'

import { gql, type TypedDocumentNode } from '@apollo/client'
import { useApolloClient } from '@apollo/client/react'
import { CollectionsView } from '@rblocks/core/cms/collections'
import {
  type WorkspaceConfigValue,
  WorkspaceConfigProvider,
} from '@rblocks/core/internal/app/workspace-config.jsx'
import { itemTitle } from '@rblocks/core/internal/cms/collections/item-title.js'
import { setNativeInputValue } from '@rblocks/core/internal/ui/form/set-native-input-value.js'
import { Toast } from '@rblocks/core/ui/toast'

import {
  collectionOperations,
  draftTalk,
  eventCollections,
  talks,
} from './collections-content'
import { EditorSession } from './editor-session'
import { SceneApp } from './scene-app'
import { markSceneReady, useFramePosition } from './scene-frame'

const workspaceConfig: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
  collections: eventCollections,
}

const collections = Object.values(eventCollections)

const TITLE = itemTitle(talks, draftTalk)
const ADDED_TITLE = ' without a map library'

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

function typedTitle(position: number) {
  const typed = (position - TYPED_FROM) / (TYPED_TO - TYPED_FROM)
  return (
    TITLE +
    ADDED_TITLE.slice(0, Math.max(0, Math.round(typed * ADDED_TITLE.length)))
  )
}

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
          draftData: { ...draftTalk.draftData, title: TITLE + ADDED_TITLE },
        },
      })
    }, EDITS_LAYER)
    return () => cache.removeOptimistic(EDITS_LAYER)
  }, [cache, saved, live])
}

function useTypedTitle() {
  const title = useFramePosition(typedTitle)
  const open = useFramePosition(isOpen)
  useEffect(() => {
    if (!open) return
    let request: number | undefined
    const write = () => {
      const input = document.querySelector<HTMLInputElement>(
        'form input[id$="_title"]',
      )
      if (input) setNativeInputValue(input, title)
      else request = requestAnimationFrame(write)
    }
    write()
    return () => {
      if (request !== undefined) cancelAnimationFrame(request)
    }
  }, [title, open])
}

/** Edits the talk next to the view, which does not render again for each letter. */
function TalkEdits() {
  useSavedTalk()
  useTypedTitle()
  return null
}

function CollectionsScene() {
  const open = useFramePosition(isOpen)
  useEffect(markSceneReady, [])
  return (
    <div className="h-dvh max-[58rem]:[&>:first-child>:first-child]:hidden!">
      <CollectionsView
        collections={collections}
        collection={talks}
        itemId={open ? draftTalk.rowId : null}
        renderCollectionLink={renderCollectionLink}
        onOpenItem={noop}
        trash={false}
        onTrashChange={noop}
      />
    </div>
  )
}

/** The talks of the event as a collection; one is opened, edited and published up to the position the homepage asks for. */
export function SceneCollections() {
  return (
    <SceneApp assets operations={collectionOperations}>
      <EditorSession>
        <WorkspaceConfigProvider value={workspaceConfig}>
          <Toast.Provider>
            <CollectionsScene />
            <TalkEdits />
          </Toast.Provider>
        </WorkspaceConfigProvider>
      </EditorSession>
    </SceneApp>
  )
}
