'use client'

import { useEffect, useRef } from 'react'

import { Serwist } from '@serwist/window'
import { useIntl } from 'react-intl'

import { useToast } from '#ui/toast'

import { messages } from './service-worker-manager.lang.js'

export interface ServiceWorkerOptions {
  /** URL of the service worker script, e.g. `/sw.js`. */
  url: string
  /** Registration scope, e.g. `/editor`. */
  scope: string
  /**
   * Registers the worker when true; when false, an existing registration
   * for the scope is removed. Defaults to true.
   */
  enabled?: boolean
}

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000
const UPDATE_CHECK_MIN_GAP_MS = 10 * 60 * 1000

const isInstalledApp = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in window.navigator &&
    (window.navigator as { standalone?: boolean }).standalone === true)

/** `getRegistration` returns the closest covering scope, which can be a host app's own worker. */
async function unregisterOwn(url: string, scope: string) {
  const registration = await navigator.serviceWorker.getRegistration(scope)
  if (!registration) return
  const worker =
    registration.active ?? registration.waiting ?? registration.installing
  if (
    registration.scope === new URL(scope, location.href).href &&
    worker?.scriptURL === new URL(url, location.href).href
  ) {
    await registration.unregister()
  }
}

function watchForUpdates(serwist: Serwist, signal: AbortSignal) {
  let lastCheck = Date.now()
  const checkForUpdates = () => {
    if (Date.now() - lastCheck < UPDATE_CHECK_MIN_GAP_MS) return
    lastCheck = Date.now()
    void serwist.update().catch(() => {})
  }
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') checkForUpdates()
  }
  document.addEventListener('visibilitychange', onVisibilityChange, { signal })
  const intervalId = setInterval(checkForUpdates, UPDATE_CHECK_INTERVAL_MS)
  signal.addEventListener('abort', () => clearInterval(intervalId))
}

export function ServiceWorkerManager({
  url,
  scope,
  enabled = true,
}: ServiceWorkerOptions) {
  const toast = useToast()
  const intl = useIntl()
  const promptContext = useRef({ toast, intl })
  useEffect(() => {
    promptContext.current = { toast, intl }
  })

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    if (!enabled) {
      void unregisterOwn(url, scope).catch(() => {})
      return
    }
    const serwist = new Serwist(url, { scope, updateViaCache: 'none' })
    let prompted = false
    const onWaiting = () => {
      if (prompted || !isInstalledApp()) return
      prompted = true
      const prompt = promptContext.current
      prompt.toast.add({
        title: prompt.intl.formatMessage(messages.updateTitle),
        description: prompt.intl.formatMessage(messages.updateDescription),
        timeout: 0,
        actionProps: {
          children: prompt.intl.formatMessage(messages.updateAction),
          onClick: () => serwist.messageSkipWaiting(),
        },
      })
    }
    const onControlling = (event: { isUpdate?: boolean }) => {
      if (event.isUpdate) window.location.reload()
    }
    serwist.addEventListener('waiting', onWaiting)
    serwist.addEventListener('controlling', onControlling)
    const updates = new AbortController()
    watchForUpdates(serwist, updates.signal)
    void serwist.register().catch((error: unknown) => {
      console.warn('Service worker registration failed', error)
    })
    return () => {
      serwist.removeEventListener('waiting', onWaiting)
      serwist.removeEventListener('controlling', onControlling)
      updates.abort()
    }
  }, [url, scope, enabled])

  return null
}
