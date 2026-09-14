'use client'

import { useCallback, useMemo, useState } from 'react'

import { useQuery } from '@apollo/client/react'

import type { ManagedUserSort } from '#gql/graphql.js'
import type { SortingState } from '#ui/data-grid'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useConnectionPagination } from '#cms/restore/use-connection-pagination.js'
import { useFragment } from '#gql/fragment-masking.js'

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

function isSortId(id: string): id is ManagedUserSort {
  return (SORT_IDS as readonly string[]).includes(id)
}

export function useAdminUsers() {
  const [query, setQuery] = useState('')
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'created_at', desc: true },
  ])

  const variables = useMemo(() => {
    const [first] = sorting
    return {
      query: query || null,
      sort: first && isSortId(first.id) ? first.id : ('created_at' as const),
      desc: first ? first.desc : true,
      first: PAGE_SIZE,
    }
  }, [query, sorting])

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

  const fetchMoreAfter = useCallback(
    (after: string) => fetchMore({ variables: { ...variables, after } }),
    [fetchMore, variables],
  )
  const pagination = useConnectionPagination(connection, fetchMoreAfter)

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
