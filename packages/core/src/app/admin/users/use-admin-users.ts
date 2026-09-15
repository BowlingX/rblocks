'use client'

import { useMemo, useState } from 'react'

import { useQuery } from '@apollo/client/react'

import type { ManagedUserSort } from '#gql/graphql.js'
import type { SortingState } from '#ui/data-grid'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFetchMorePagination } from '#cms/restore/use-connection-pagination.js'
import { useFragment } from '#gql/fragment-masking.js'
import { sortVariables } from '#ui/data-grid'

import { AdminUsersQuery, ManagedUserRowFragment } from '../operations.js'

const PAGE_SIZE = 50
const SORT_IDS: readonly ManagedUserSort[] = [
  'name',
  'email',
  'role',
  'status',
  'created_at',
  'last_seen_at',
]

export function useAdminUsers() {
  const [query, setQuery] = useState('')
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'created_at', desc: true },
  ])

  const variables = useMemo(
    () => ({
      query: query || null,
      ...sortVariables(sorting, SORT_IDS, 'created_at'),
      first: PAGE_SIZE,
    }),
    [query, sorting],
  )

  const refetchQueries = useMemo(
    () => [{ query: AdminUsersQuery, variables }],
    [variables],
  )
  const { data, loading, fetchMore } = useQuery(AdminUsersQuery, {
    variables,
    fetchPolicy: 'cache-and-network',
  })
  const connection = data?.searchManagedUsers
  const users = useFragment(
    ManagedUserRowFragment,
    useCompactNodes(connection?.nodes),
  )

  const pagination = useFetchMorePagination(connection, fetchMore, variables)

  return {
    users,
    loading,
    query,
    setQuery,
    sorting,
    setSorting,
    refetchQueries,
    ...pagination,
  }
}
