'use client'

import { useCallback, useState } from 'react'

import { useIntl } from 'react-intl'

import type { PreviewContext } from '#preview'

import { useEditorContentSource } from '#app/apollo'
import { useOptionalAuthClient } from '#app/auth/client.jsx'
import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { useOptionalToast } from '#ui/toast'

import type { SitePreviewTarget } from './preview-target-href.js'

import { resolveSitePreviewUrl } from './resolve-site-preview-url.js'

/** Reserves a tab during the click, then resolves the correct live/draft path and gets an editor-bound token. */
export function useOpenSitePreview() {
  const config = useOptionalWorkspaceConfig()
  const auth = useOptionalAuthClient()
  const source = useEditorContentSource()
  const toast = useOptionalToast()
  const intl = useIntl()
  const [pending, setPending] = useState(false)
  const open = useCallback(
    async (
      target: SitePreviewTarget,
      live: boolean,
      context?: PreviewContext,
    ) => {
      if (!config?.preview || !auth || pending) return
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
      setPending(true)
      try {
        const href = await resolveSitePreviewUrl(
          {
            previewUrl: config.preview.url,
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
          title: intl.formatMessage({
            defaultMessage: 'Could not open preview',
          }),
          description: error instanceof Error ? error.message : undefined,
        })
      } finally {
        setPending(false)
      }
    },
    [config, auth, source, toast, intl, pending],
  )
  return { enabled: Boolean(config?.preview && auth), pending, open }
}
