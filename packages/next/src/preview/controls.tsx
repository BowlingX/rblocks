'use client'

import { lazy, Suspense, useSyncExternalStore } from 'react'

import {
  PreviewControls,
  type PreviewControlsProps,
} from '@rblocks/core/preview/client'

interface NativeView {
  webkit?: { messageHandlers?: { rblocks?: unknown } }
}

const subscribe = () => () => {}
const inNativeView = () =>
  Boolean((window as NativeView).webkit?.messageHandlers?.rblocks)
const onServer = () => false

const loadNative = () => import('@rblocks/native-bridge/preview')
/** The native view starts loading the adapter with the page, beside hydration. */
const loading =
  typeof window !== 'undefined' && inNativeView() ? loadNative() : null

const NativeControls = lazy(() =>
  (loading ?? loadNative()).then((module) => ({
    default: module.NativePreviewControls,
  })),
)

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
