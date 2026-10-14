import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'
import type { ResolveAction } from '#cms/external-data/types.js'
import type { field } from '#schema/fields/index.js'

import { editorContentSource } from '#app/apollo/editor-content-source.jsx'
import { composeResolveAction } from '#cms/external-data/compose-resolve-action.js'

import { ListFieldsStory } from '../list-field/list-field.story-fixtures.jsx'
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

/** Collection fields in the editor's props form next to the items the editor's collection resolver returns. */
export const CollectionFieldsStory = (props: {
  props: ReturnType<typeof field.object>
  initial?: Record<string, unknown>
}) => (
  <ListFieldsStory
    {...props}
    workspaceConfig={workspaceConfig}
    resolve={resolve}
  />
)
