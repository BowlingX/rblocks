import { type FormEvent, useCallback, useState } from 'react'

import { PreviewRefusedError } from '#preview/client/submit-settings.js'

/** Submits a settings form through `apply`, showing a failure that did not end preview. */
export function usePreviewSettingsSubmit(
  apply: (data: FormData) => Promise<void>,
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
        await apply(new FormData(event.currentTarget))
      } catch (failure) {
        setPending(false)
        if (!(failure instanceof PreviewRefusedError)) setFailed(true)
      }
    },
    [apply],
  )
  return { submit, pending, failed }
}
