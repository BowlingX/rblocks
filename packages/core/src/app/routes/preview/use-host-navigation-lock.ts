'use client'

import { useCallback, useEffect, useMemo, useRef } from 'react'

import { useHref, useLocation } from 'react-router'

import { guardNavigation } from '#frame'

import { buildExitPath, isPreviewPath } from './preview-path.js'

// Router pushes land a few frames after the interaction that caused them.
const INTERACTION_WINDOW_MS = 1000

function routeOf(url: URL, hashRouting: boolean) {
  return hashRouting ? new URL(url.hash.slice(1) || '/', url.origin) : url
}

export function isOwnNavigation(
  destination: URL,
  exit: URL,
  hashRouting: boolean,
) {
  const route = routeOf(destination, hashRouting)
  if (route.hash) return false
  return isPreviewPath(route.pathname) || destination.href === exit.href
}

/**
 * Cancels and reports host navigations that follow an interaction inside the
 * preview, unless they move between preview URLs or leave through the exit
 * path. Returns the handler that records an interaction.
 */
export function useHostNavigationLock(onBlockedNavigation: () => void) {
  const { pathname, search } = useLocation()
  const exitPath = useMemo(
    () => buildExitPath(pathname, search),
    [pathname, search],
  )
  const exitHref = useHref(exitPath)
  const hashRouting = exitHref.startsWith('#')

  const callbackRef = useRef(onBlockedNavigation)
  useEffect(() => {
    callbackRef.current = onBlockedNavigation
  })

  const interactedAtRef = useRef(Number.NEGATIVE_INFINITY)
  const markInteraction = useCallback(() => {
    interactedAtRef.current = performance.now()
  }, [])

  useEffect(() => {
    const exit = new URL(exitHref, window.location.href)
    return guardNavigation(
      window.navigation,
      (event) =>
        performance.now() - interactedAtRef.current <= INTERACTION_WINDOW_MS &&
        !isOwnNavigation(new URL(event.destination.url), exit, hashRouting),
      () => callbackRef.current(),
    )
  }, [exitHref, hashRouting])

  return markInteraction
}
