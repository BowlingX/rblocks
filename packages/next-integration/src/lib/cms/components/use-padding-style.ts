import { useMemo } from 'react'

export function usePaddingStyle(
  paddingTop: number | undefined,
  paddingBottom: number | undefined,
  fallback?: number,
) {
  return useMemo(
    () => ({
      paddingTop: paddingTop ?? fallback,
      paddingBottom: paddingBottom ?? fallback,
    }),
    [paddingTop, paddingBottom, fallback],
  )
}
