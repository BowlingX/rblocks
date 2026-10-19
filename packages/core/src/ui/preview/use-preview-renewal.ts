'use client'

import { useCallback, useEffect, useState } from 'react'

import type { PreviewStatus } from '#preview'

import { scheduleRenewal } from '#preview/client/renewal.js'
import { postPreviewForm } from '#preview/client/submit-settings.js'

/** Keeps the session alive through the editor's login and ends preview once the login refuses. */
export function usePreviewRenewal(
  action: string,
  authUrl: string,
  session: PreviewStatus | null,
) {
  const [ended, setEnded] = useState(false)
  const end = useCallback(async () => {
    const data = new FormData()
    data.set('action', 'exit')
    await postPreviewForm(action, data).catch(() => null)
    setEnded(true)
  }, [action])
  useEffect(() => {
    if (ended) return
    return scheduleRenewal({
      action,
      authUrl,
      session,
      onEnded: () => void end(),
    })
  }, [action, authUrl, end, ended, session])
  return { ended, end }
}
