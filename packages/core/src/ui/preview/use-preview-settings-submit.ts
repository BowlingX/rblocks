import { type FormEvent, useCallback, useState } from 'react'

import type { PreviewContext } from '#preview'

import {
  PreviewRefusedError,
  submitPreviewSettings,
} from '#preview/client/submit-settings.js'

function reloadAt(href: string) {
  if (href === window.location.href) window.location.reload()
  else window.location.assign(href)
}

export function usePreviewSettingsSubmit(
  action: string,
  authUrl: string,
  context: PreviewContext,
  onEnded: () => void,
) {
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      if (event.defaultPrevented) return
      event.preventDefault()
      setPending(true)
      setFailed(false)
      try {
        reloadAt(
          await submitPreviewSettings({
            action,
            authUrl,
            context,
            site: window.location.origin,
            data: new FormData(event.currentTarget),
          }),
        )
      } catch (failure) {
        setPending(false)
        if (failure instanceof PreviewRefusedError) onEnded()
        else setFailed(true)
      }
    },
    [action, authUrl, context, onEnded],
  )
  return { submit, pending, failed }
}
