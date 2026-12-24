'use client'

import { useCallback, useMemo } from 'react'

import { useApolloClient, useQuery } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'
import type { CheckTreeSlugQuery as CheckTreeSlugResult } from '#gql/graphql.js'
import type { FieldInfo } from '#ui/form/field'

import { CheckTreeSlugQuery } from '#cms/tree-core'
import {
  locationSlugPath,
  parentIdOf,
  useTreeLocation,
} from '#editor/tree-location'
import { ErrorCode } from '#errors'
import { errorMessages } from '#errors/error-messages.js'
import { useDebouncedValue } from '#ui/shared/use-debounced-value.js'

import { messages } from './create-document.lang.js'

export interface SlugTarget {
  slug: string
  parentId: string | null
}

export type SlugCheck = NonNullable<CheckTreeSlugResult['checkTreeSlug']>

const CHECK_DELAY_MS = 250

/** A slug path as an address, "/" being the root. */
const addressOf = (slugPath: string | null) => `/${slugPath ?? ''}`

/** Asks the server for one answer, for the moment a form is submitted. */
export function useSlugPreflight(tree: WorkspaceKind) {
  const client = useApolloClient()
  return useCallback(
    async (target: SlugTarget) => {
      const { data } = await client.query({
        query: CheckTreeSlugQuery,
        variables: { tree, ...target },
        fetchPolicy: 'network-only',
      })
      return data?.checkTreeSlug ?? null
    },
    [client, tree],
  )
}

/** The answer for what is typed, asked once typing rests; null while it is out. */
function useLiveSlugCheck(
  tree: WorkspaceKind,
  { slug, parentId }: SlugTarget,
  skip: boolean,
) {
  const typed = useMemo(
    () => ({ variables: { tree, slug, parentId }, skip }),
    [tree, slug, parentId, skip],
  )
  const settled = useDebouncedValue(typed, CHECK_DELAY_MS)
  const { data, loading } = useQuery(CheckTreeSlugQuery, {
    ...settled,
    fetchPolicy: 'network-only',
  })
  const answered = !loading && settled === typed
  return (answered && data?.checkTreeSlug) || null
}

/** Why the slug of a check cannot be used, naming who holds it; null when it can. */
export function useSlugProblemMessage() {
  const intl = useIntl()
  return useCallback(
    ({ problem, holderName, slugPath }: SlugCheck) => {
      if (!problem) return null
      return holderName
        ? intl.formatMessage(messages.slugTaken, {
            name: holderName,
            path: addressOf(slugPath),
          })
        : intl.formatMessage(errorMessages[problem])
    },
    [intl],
  )
}

interface SlugInfoOptions {
  tree: WorkspaceKind
  /** Location value the slug path continues. */
  location: string
  slug: string
  /** Whether an empty slug makes the homepage. */
  homepage: boolean
}

/** The address a slug makes, checked once the server answered, or why it cannot be used. */
export function useSlugInfo({
  tree,
  location,
  slug,
  homepage,
}: SlugInfoOptions): FieldInfo {
  const parentPath = locationSlugPath(useTreeLocation(), location)
  const target = { slug, parentId: parentIdOf(location) }
  const check = useLiveSlugCheck(tree, target, slug === '' && !homepage)
  const problemMessage = useSlugProblemMessage()
  // A location that is gone is an error of its own field, once the form is submitted.
  if (!check || check.problem === ErrorCode.TreeParentMissing) {
    const typed = [parentPath, slug].filter(Boolean).join('/')
    return { message: addressOf(typed) }
  }
  const problem = problemMessage(check)
  return problem
    ? { message: problem, status: 'error' }
    : { message: addressOf(check.slugPath), status: 'success' }
}
