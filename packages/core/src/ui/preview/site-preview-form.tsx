import { type FormEvent, type ReactNode, useCallback, useRef } from 'react'

/** Read the destination on submit: a persistent layout may have navigated since opening. */
export function SitePreviewForm({
  action,
  children,
  className,
  id,
  hidden,
  onSubmit,
}: {
  action: string
  children: ReactNode
  className?: string
  id?: string
  hidden?: boolean
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void
}) {
  const next = useRef<HTMLInputElement>(null)
  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      if (next.current)
        next.current.value = `${window.location.pathname}${window.location.search}${window.location.hash}`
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
      className={className}
      onSubmit={submit}
    >
      <input ref={next} type="hidden" name="next" defaultValue="/" />
      {children}
    </form>
  )
}
