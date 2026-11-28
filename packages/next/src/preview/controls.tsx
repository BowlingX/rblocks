'use client'

import { lazy, Suspense, useSyncExternalStore } from 'react'

import {
  PreviewControls,
  type PreviewControlsProps,
} from '@rblocks/core/preview/client'

const NativeControls = lazy(() =>
  import('@rblocks/native-bridge/preview').then((module) => ({
    default: module.NativePreviewControls,
  })),
)

interface NativeView {
  webkit?: { messageHandlers?: { rblocks?: unknown } }
}

const subscribe = () => () => {}
const inNativeView = () =>
  Boolean((window as NativeView).webkit?.messageHandlers?.rblocks)
const onServer = () => false

/** The preview toolbar, which the native app's web view shows natively instead; only that view loads the native adapter. */
export function SitePreviewControls(props: PreviewControlsProps) {
  const native = useSyncExternalStore(subscribe, inNativeView, onServer)
  if (!native) return <PreviewControls {...props} />
  return (
    <Suspense fallback={null}>
      <NativeControls
        action={props.action}
        authUrl={props.authUrl}
        session={props.session}
      />
    </Suspense>
  )
}
