import { type FormEvent, useCallback, useState } from 'react'

import {
  PreviewSettingsError,
  submitPreviewSettings,
} from '../../preview/client/submit-settings.js'

export function usePreviewSettingsSubmit(action: string, authUrl?: string) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<'applyFailed' | 'renewalFailed' | null>(
    null,
  )
  const submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      if (event.defaultPrevented) return
      event.preventDefault()
      if (pending) return
      setPending(true)
      setError(null)
      try {
        const next = await submitPreviewSettings({
          action,
          authUrl,
          site: window.location.origin,
          data: new FormData(event.currentTarget),
        })
        // Assigning the same fragment URL is only a same-document navigation.
        if (next === window.location.href) window.location.reload()
        else window.location.assign(next)
      } catch (failure) {
        setError(
          failure instanceof PreviewSettingsError
            ? failure.reason
            : 'applyFailed',
        )
        setPending(false)
      }
    },
    [action, authUrl, pending],
  )
  return { submit, pending, error }
}
