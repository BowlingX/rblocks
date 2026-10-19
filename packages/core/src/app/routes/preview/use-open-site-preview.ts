'use client'

import { useCallback, useRef, useState } from 'react'

import { useIntl } from 'react-intl'

import type { PreviewContext } from '#preview'

import { useEditorContentSource } from '#app/apollo'
import { useOptionalAuthClient } from '#app/auth/client.jsx'
import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { useErrorMessage } from '#errors/use-error-message.js'
import { useOptionalToast } from '#ui/toast'

import type { SitePreviewTarget } from './preview-target-href.js'

import { resolveSitePreviewUrl } from './resolve-site-preview-url.js'

/** Reserves a tab during the click, starts draft preview (or exits it for live) on the site, then opens the page in that tab. */
export function useOpenSitePreview() {
  const config = useOptionalWorkspaceConfig()
  const auth = useOptionalAuthClient()
  const source = useEditorContentSource()
  const toast = useOptionalToast()
  const intl = useIntl()
  const errorMessage = useErrorMessage()
  const inFlight = useRef(false)
  const [pending, setPending] = useState(false)
  const open = useCallback(
    async (
      target: SitePreviewTarget,
      live: boolean,
      context?: PreviewContext,
    ) => {
      if (!config?.previewUrl || !auth || inFlight.current) return
      const tab = window.open('about:blank', '_blank')
      if (!tab) {
        toast?.add({
          title: intl.formatMessage({
            defaultMessage: 'Allow popups to open the site preview.',
          }),
        })
        return
      }
      tab.opener = null
      inFlight.current = true
      setPending(true)
      try {
        const href = await resolveSitePreviewUrl(
          {
            previewUrl: config.previewUrl,
            source,
            auth,
            intl,
            resolveDocumentHref: config.resolveDocumentHref,
          },
          target,
          live,
          context,
        )
        if (!tab.closed) tab.location.replace(href)
      } catch (error) {
        tab.close()
        toast?.add({
          type: 'error',
          title: intl.formatMessage({
            defaultMessage: 'Could not open preview',
          }),
          description: errorMessage(error),
        })
      } finally {
        inFlight.current = false
        setPending(false)
      }
    },
    [config, auth, source, toast, intl, errorMessage],
  )
  return { enabled: Boolean(config?.previewUrl && auth), pending, open }
}
