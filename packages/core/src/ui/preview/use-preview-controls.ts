'use client'

import { useCallback } from 'react'

import type { PreviewStatus } from '#preview'

import { usePreviewDocument } from '#preview/client/document.jsx'
import {
  PreviewRefusedError,
  submitPreviewSettings,
} from '#preview/client/submit-settings.js'

import { usePreviewRenewal } from './use-preview-renewal.js'

/** Opens `href`, reloading when the browser shows it already. */
export function reloadAt(href: string) {
  if (href === window.location.href) window.location.reload()
  else window.location.assign(href)
}

/**
 * The preview toolbar without its UI: the rendered document, the session's
 * renewal, and applying settings, which reloads the page they come back to.
 * A refusal ends preview.
 */
export function usePreviewControls(
  action: string,
  authUrl: string,
  session: PreviewStatus | null,
) {
  const document = usePreviewDocument()
  const { ended, end } = usePreviewRenewal(action, authUrl, session)
  const context = session?.context
  const apply = useCallback(
    async (data: FormData) => {
      try {
        reloadAt(
          await submitPreviewSettings({
            action,
            authUrl,
            context,
            site: window.location.origin,
            data,
          }),
        )
      } catch (failure) {
        if (failure instanceof PreviewRefusedError) void end()
        throw failure
      }
    },
    [action, authUrl, context, end],
  )
  return { document, ended, end, apply }
}

export type PreviewControlsState = ReturnType<typeof usePreviewControls>
