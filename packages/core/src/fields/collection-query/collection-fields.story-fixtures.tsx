import { useEffect, useState } from 'react'

import { ApolloProvider } from '@apollo/client/react'
import * as Y from 'yjs'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'
import type { ExternalDataStore } from '#cms/external-data/store/create-store.js'
import type { ResolveAction } from '#cms/external-data/types.js'

import { editorContentSource } from '#app/apollo/editor-content-source.jsx'
import { WorkspaceConfigProvider } from '#app/workspace-config.jsx'
import { createPageDocument } from '#cms'
import { createStoryApolloClient } from '#cms/apollo/apollo.story-fixtures.js'
import { composeResolveAction } from '#cms/external-data/compose-resolve-action.js'
import { createExternalDataStore } from '#cms/external-data/store/create-store.js'
import { EditorStoreProvider } from '#editor/editor-store-context.jsx'
import {
  ComponentPropsForm,
  useStoreExternalData,
} from '#editor/sidebar/component-props-form'
import { SelectNodeOnMount } from '#editor/stories/editor-store.story-fixtures.jsx'
import { defineComponent } from '#schema/component.js'
import { field } from '#schema/fields/index.js'
import { Text } from '#ui/text'

import { fieldCollections } from './collection-field-data.story-fixtures.js'
import { createEditorCollectionResolver } from './resolver.js'

const workspaceConfig: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
  collections: fieldCollections,
}

const resolve: ResolveAction = composeResolveAction(undefined, [
  createEditorCollectionResolver({
    collections: fieldCollections,
    source: editorContentSource('/api/graphql'),
    props: { resolve: (requests) => resolve(requests) },
  }),
])

interface ResolvedItem {
  id: string
  data: Record<string, unknown>
}

const itemsOf = (data: unknown) =>
  (data as { items?: ResolvedItem[] } | undefined)?.items ?? []

const itemTitle = ({ id, data }: ResolvedItem) =>
  String(data['title'] ?? data['name'] ?? id)

function ResolvedItems({
  store,
  nodeId,
  fields,
}: {
  store: ExternalDataStore
  nodeId: string
  fields: readonly string[]
}) {
  const data = useStoreExternalData(store, nodeId)
  return (
    <section aria-label="Resolved items">
      {fields.map((key) => (
        <div key={key}>
          <Text variant="heading3">{key}</Text>
          <Text variant="secondary">{data?.[key]?.status ?? 'idle'}</Text>
          <ul data-testid={`items-${key}`}>
            {itemsOf(data?.[key]?.data).map((item) => (
              <Text key={item.id} render={<li />}>
                {itemTitle(item)}
              </Text>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

function createStoryNode(
  props: ReturnType<typeof field.object>,
  initial: Record<string, unknown>,
) {
  const schema = defineComponent({ type: 'list', displayLabel: 'List', props })
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: { list: schema },
  })
  const nodeId = doc.addNode('root', 'list', initial)
  const store = createExternalDataStore({ doc, resolve })
  const registry = { list: { schema, component: () => null } }
  return { doc, nodeId, store, registry }
}

const NO_PROPS: Record<string, unknown> = {}

/**
 * Renders collection fields in the editor's props form at sidebar width, next to
 * the items the editor's collection resolver returns for the current values.
 */
export function CollectionFieldsStory({
  props,
  initial = NO_PROPS,
}: {
  props: ReturnType<typeof field.object>
  initial?: Record<string, unknown>
}) {
  const [client] = useState(createStoryApolloClient)
  const [node] = useState(() => createStoryNode(props, initial))
  useEffect(() => {
    node.store.fetchAll()
    return node.store.observe()
  }, [node])
  return (
    <ApolloProvider client={client}>
      <WorkspaceConfigProvider value={workspaceConfig}>
        <EditorStoreProvider>
          <SelectNodeOnMount nodeId={node.nodeId} />
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '360px 1fr',
              gap: '2rem',
              alignItems: 'start',
            }}
          >
            <ComponentPropsForm
              doc={node.doc}
              registry={node.registry}
              externalDataStore={node.store}
            />
            <ResolvedItems
              store={node.store}
              nodeId={node.nodeId}
              fields={Object.keys(props.shape)}
            />
          </div>
        </EditorStoreProvider>
      </WorkspaceConfigProvider>
    </ApolloProvider>
  )
}
