import { useEffect, useState } from 'react'

import { ApolloProvider } from '@apollo/client/react'
import * as Y from 'yjs'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'
import type { ExternalDataStore } from '#cms/external-data/store/create-store.js'
import type { ResolveAction } from '#cms/external-data/types.js'

import { WorkspaceConfigProvider } from '#app/workspace-config.jsx'
import { createPageDocument } from '#cms'
import { createStoryApolloClient } from '#cms/apollo/apollo.story-fixtures.js'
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

export interface ResolvedItem {
  id: string
  name?: string
  data: Record<string, unknown>
}

const itemsOf = (data: unknown) =>
  (data as { items?: ResolvedItem[] } | undefined)?.items ?? []

const itemTitle = ({ id, name, data }: ResolvedItem) =>
  String(data['title'] ?? data['name'] ?? name ?? id)

function ResolvedItems({
  store,
  nodeId,
  fields,
  itemLabel,
}: {
  store: ExternalDataStore
  nodeId: string
  fields: readonly string[]
  itemLabel: (item: ResolvedItem) => string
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
                {itemLabel(item)}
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
  resolve: ResolveAction,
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

/** Renders list fields in the editor's props form at sidebar width, next to the items `resolve` returns for the current values. */
export function ListFieldsStory({
  props,
  initial = NO_PROPS,
  workspaceConfig,
  resolve,
  itemLabel = itemTitle,
}: {
  props: ReturnType<typeof field.object>
  initial?: Record<string, unknown>
  workspaceConfig: WorkspaceConfigValue
  resolve: ResolveAction
  itemLabel?: (item: ResolvedItem) => string
}) {
  const [client] = useState(createStoryApolloClient)
  const [node] = useState(() => createStoryNode(props, initial, resolve))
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
              itemLabel={itemLabel}
            />
          </div>
        </EditorStoreProvider>
      </WorkspaceConfigProvider>
    </ApolloProvider>
  )
}
