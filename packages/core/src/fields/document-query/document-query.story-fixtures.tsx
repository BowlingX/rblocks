import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'
import type { ResolveAction } from '#cms/external-data/types.js'
import type { VariantContext } from '#cms/static/variant-context.js'
import type { field } from '#schema/fields/index.js'

import { editorContentSource } from '#app/apollo/editor-content-source.jsx'
import { composeResolveAction } from '#cms/external-data/compose-resolve-action.js'

import {
  ListFieldsStory,
  type ResolvedItem,
} from '../list-field/list-field.story-fixtures.jsx'
import { documentTypes } from './document-query-data.story-fixtures.js'
import { createEditorDocumentResolver } from './resolver.js'

const workspaceConfig: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
  documentTypeRegistry: documentTypes,
}

const resolveFor = (context?: VariantContext): ResolveAction => {
  const resolve: ResolveAction = composeResolveAction(undefined, [
    createEditorDocumentResolver({
      documentTypes,
      source: editorContentSource('/api/graphql'),
      props: { resolve: (requests) => resolve(requests) },
      context,
    }),
  ])
  return resolve
}

const describedItem = ({ name, data }: ResolvedItem) =>
  data['description'] ? `${name}: ${String(data['description'])}` : String(name)

/** Document fields in the editor's props form next to the pages the editor's documents resolver returns; `pinned` pins a variant like the open page. */
export function DocumentFieldsStory({
  props,
  initial,
  pinned,
}: {
  props: ReturnType<typeof field.object>
  initial?: Record<string, unknown>
  pinned?: string
}) {
  return (
    <ListFieldsStory
      props={props}
      initial={initial}
      workspaceConfig={workspaceConfig}
      resolve={resolveFor(pinned ? { variants: [pinned] } : undefined)}
      itemLabel={describedItem}
    />
  )
}
