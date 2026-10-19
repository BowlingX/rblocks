import { type FormEvent, type ReactNode, useCallback, useRef } from 'react'

import { relativeHref } from '#utils/url'

/** Read the destination on submit: a persistent layout may have navigated since opening. */
export function SitePreviewForm({
  action,
  children,
  id,
  hidden,
  onSubmit,
}: {
  action: string
  children: ReactNode
  id?: string
  hidden?: boolean
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void
}) {
  const next = useRef<HTMLInputElement>(null)
  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      if (next.current) next.current.value = relativeHref(window.location)
      onSubmit?.(event)
    },
    [onSubmit],
  )
  return (
    <form
      id={id}
      hidden={hidden}
      action={action}
      method="post"
      onSubmit={submit}
    >
      <input ref={next} type="hidden" name="next" defaultValue="/" />
      {children}
    </form>
  )
}
