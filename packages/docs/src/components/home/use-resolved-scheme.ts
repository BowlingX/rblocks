'use client'

import { useEffect, useState } from 'react'

import { useTheme } from 'next-themes'

export function useResolvedScheme(): 'light' | 'dark' {
  const { resolvedTheme } = useTheme()
  const [scheme, setScheme] = useState<'light' | 'dark'>('light')
  useEffect(() => {
    setScheme(resolvedTheme === 'dark' ? 'dark' : 'light')
  }, [resolvedTheme])
  return scheme
}
