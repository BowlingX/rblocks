'use client'

import { createContext } from 'react'

/** URL prefix a remote picture id is appended to; without it every participant shows the initial. */
export const PresenceAvatarBase = createContext<string | null>(null)
