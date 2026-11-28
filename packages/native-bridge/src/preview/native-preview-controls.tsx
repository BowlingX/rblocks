'use client'

import { useEffect, useMemo, useState } from 'react'

import type { PreviewStatus } from '@rblocks/core/preview'

import {
  answeredDestination,
  PreviewRefusedError,
  postPreviewForm,
} from '@rblocks/core/internal/preview/client/submit-settings.js'
import {
  initialSelection,
  pinsOtherDocuments,
  settingsFields,
} from '@rblocks/core/internal/ui/preview/preview-settings-fields.js'
import {
  reloadAt,
  usePreviewControls,
} from '@rblocks/core/internal/ui/preview/use-preview-controls.js'
import { relativeHref } from '@rblocks/core/internal/utils/url/index.js'

import type {
  NativeMessages,
  PageMessages,
  PayloadInput,
  PreviewSelection,
} from '#protocol'

import {
  BridgeSession,
  Configured,
  useBridge,
  useBridgeHandlers,
} from '#bridge'
import {
  BridgeError,
  type BridgeTransport,
  type MessageHandlers,
  webkitTransport,
} from '#transport'

export interface NativePreviewControlsProps {
  /** The site's preview route. */
  action: string
  /** Browser-facing Better Auth base URL, used to renew through the editor's login. */
  authUrl: string
  /** Null once the session ended; the page then renews it or ends preview. */
  session: PreviewStatus | null
  /** The channel to the native app; the web view's `rblocks` handler by default. */
  transport?: BridgeTransport | undefined
}

type PreviewState = PayloadInput<PageMessages, 'preview.state'>

type Handlers = MessageHandlers<NativeMessages>

/** A preview route submission that comes back to the page the web view shows. */
function comingBack(fields: Record<string, string>) {
  const data = new FormData()
  for (const [name, value] of Object.entries(fields)) data.set(name, value)
  data.set('next', relativeHref(window.location))
  return data
}

function settingsData(selection: PreviewSelection, documentId?: string) {
  return comingBack(settingsFields(selection, documentId))
}

async function exitPreview(action: string) {
  const next = await answeredDestination(
    await postPreviewForm(action, comingBack({ action: 'exit' })),
    window.location.origin,
  )
  if (!next) throw new Error('The preview route answered no page on the site.')
  reloadAt(next)
}

async function answered(action: Promise<void>) {
  try {
    await action
  } catch (failure) {
    if (!(failure instanceof PreviewRefusedError)) throw failure
    throw new BridgeError({ code: 'rejected', message: failure.message })
  }
  return {}
}

function PreviewReporter({
  action,
  authUrl,
  session,
}: Omit<NativePreviewControlsProps, 'transport'>) {
  const { runtime } = useBridge()
  const { document, ended, apply } = usePreviewControls(
    action,
    authUrl,
    session,
  )
  const context = session?.context
  const state = useMemo<PreviewState>(
    () => ({
      settings:
        context && !ended
          ? {
              document,
              selection: initialSelection(context, document),
              otherPins: pinsOtherDocuments(context, document),
            }
          : null,
      ended,
    }),
    [context, document, ended],
  )
  useEffect(() => runtime.emit('preview.state', state), [runtime, state])
  const handlers = useMemo<Handlers>(
    () => ({
      'preview.apply': ({ selection }) =>
        answered(apply(settingsData(selection, document?.documentId))),
      'preview.exit': () => answered(exitPreview(action)),
    }),
    [action, apply, document],
  )
  useBridgeHandlers(handlers)
  return null
}

/** Hands the site's preview toolbar to the native app: says hello as the preview surface, reports the session's settings and applies native's. */
export function NativePreviewControls({
  transport,
  ...props
}: NativePreviewControlsProps) {
  const [channel] = useState(() => transport ?? webkitTransport())
  if (!channel) return null
  return (
    <BridgeSession transport={channel} surface="preview">
      <Configured>
        <PreviewReporter {...props} />
      </Configured>
    </BridgeSession>
  )
}
