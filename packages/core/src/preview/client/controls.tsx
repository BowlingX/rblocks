'use client'

import { lazy, useSyncExternalStore } from 'react'

import type { PreviewControlsProps } from '#ui/preview/site-preview-controls.jsx'

export type { PreviewControlsProps }

const Controls = lazy(() =>
  import('#ui/preview/site-preview-controls.jsx').then((module) => ({
    default: module.PreviewControls,
  })),
)

const subscribe = () => () => {}
const inBrowser = () => true
const onServer = () => false

/** Loads the toolbar UI in the browser, so visitors without a preview session never download it. */
export function PreviewControls(props: PreviewControlsProps) {
  const hydrated = useSyncExternalStore(subscribe, inBrowser, onServer)
  return hydrated ? <Controls {...props} /> : null
}
