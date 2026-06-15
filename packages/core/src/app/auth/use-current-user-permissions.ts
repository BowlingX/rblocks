'use client'

import { useMemo } from 'react'

import type { Permission } from '#gql/graphql.js'

import { useSession } from './client.js'

interface UseCurrentUserPermissions {
  permissions: Permission[]
  can: (permission: Permission) => boolean
}

export function useCurrentUserPermissions(): UseCurrentUserPermissions {
  const { data } = useSession()

  return useMemo(() => {
    const permissions = data?.permissions ?? []
    return {
      permissions,
      can: (permission: Permission) => permissions.includes(permission),
    }
  }, [data])
}
