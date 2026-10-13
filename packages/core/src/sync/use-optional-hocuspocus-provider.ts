'use client'

import { use } from 'react'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'

export function useOptionalHocuspocusProvider() {
  return use(HocuspocusRoomContext)?.provider ?? null
}
