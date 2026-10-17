import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { type IntlShape, useIntl } from 'react-intl'

import type { AuditPublishChangeOptionFragment as ChangeOption } from '#gql/graphql.js'
import type { AsyncSearchFn } from '#ui/form/combobox'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { abortableContext } from '#cms/apollo/abortable-context.js'
import { compactNodes } from '#cms/restore/use-compact-nodes.js'
import {
  type FragmentType,
  useFragment as unmask,
} from '#gql/fragment-masking.js'
import { type CollectionRegistry, collectionLabel } from '#schema/collection.js'

import {
  AuditPublishChangeOptionFragment,
  AuditPublishChangeOptionsQuery,
} from '../operations.js'
import { withVariantName } from './audit-event-format.js'
import { messages } from './audit.lang.js'

const CHANGE_OPTION_LIMIT = 50

export const changesOf = (
  nodes:
    | readonly (FragmentType<typeof AuditPublishChangeOptionFragment> | null)[]
    | undefined,
) => unmask(AuditPublishChangeOptionFragment, compactNodes(nodes))

function changeOption(
  change: ChangeOption,
  intl: IntlShape,
  collections: CollectionRegistry | undefined,
) {
  const name = change.label || intl.formatMessage(messages.untitled)
  return {
    value: change.rowId,
    label: withVariantName(name, change.variantName, intl),
    ...(change.collectionName
      ? { description: collectionLabel(collections, change.collectionName) }
      : {}),
  }
}

/** Searches the changes of a publish by label; `initial` names the change shown first. */
export function useChangeSearch(auditId: string, initial: ChangeOption | null) {
  const client = useApolloClient()
  const intl = useIntl()
  const collections = useOptionalWorkspaceConfig()?.collections
  const search = useCallback<AsyncSearchFn<string>>(
    async (query, signal) => {
      const { data } = await client.query({
        query: AuditPublishChangeOptionsQuery,
        variables: {
          auditId,
          search: query || null,
          first: CHANGE_OPTION_LIMIT,
        },
        context: abortableContext(signal),
      })
      return changesOf(data?.auditPublishDetail?.changes.nodes).map((change) =>
        changeOption(change, intl, collections),
      )
    },
    [client, auditId, intl, collections],
  )
  const resolve = useCallback(
    (values: string[]) =>
      Promise.resolve(
        initial && values.includes(initial.rowId)
          ? [changeOption(initial, intl, collections)]
          : [],
      ),
    [initial, intl, collections],
  )
  return { search, resolve }
}
