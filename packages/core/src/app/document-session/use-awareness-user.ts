'use client'

import { useMemo } from 'react'

import type { AwarenessUser } from '#sync/awareness-user.js'

import { useSession } from '#app/auth/client.jsx'
import {
  ANONYMOUS_AWARENESS_USER,
  colorForUser,
  SESSION_COLOR,
} from '#sync/awareness-user.js'
import { isUuid } from '#utils/uuid'

/** The signed-in user as other collaborators see them: name, color and avatar. */
export function useAwarenessUser(): AwarenessUser {
  const { data } = useSession()
  const avatar = data?.user.image?.split('/').at(-1)
  return useMemo(
    () => ({
      name: data?.user.name ?? ANONYMOUS_AWARENESS_USER.name,
      color: data?.user.id ? colorForUser(data.user.id) : SESSION_COLOR,
      ...(isUuid(avatar) ? { avatar } : {}),
    }),
    [data?.user.name, data?.user.id, avatar],
  )
}
