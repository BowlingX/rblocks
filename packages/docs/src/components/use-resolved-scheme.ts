'use client'

import { useEffect, useState } from 'react'

import { useTheme } from 'next-themes'

type ResolvedScheme = 'light' | 'dark' | 'system'

export function useResolvedScheme() {
  const { resolvedTheme } = useTheme()
  const [scheme, setScheme] = useState<ResolvedScheme>('system')
  useEffect(() => {
    setScheme(resolvedTheme === 'dark' ? 'dark' : 'light')
  }, [resolvedTheme])
  return scheme
}
