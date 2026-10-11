'use client'

import {
  type ReactNode,
  useActionState,
  useImperativeHandle,
  useState,
} from 'react'

import type { NewsletterProps } from '@/lib/cms/schemas/newsletter.schema'

import {
  type SubscribeState,
  type SubscribeStatus,
  subscribe,
} from '@/lib/cms/actions/newsletter'

type NewsletterFormProps = Pick<
  NewsletterProps,
  'placeholder' | 'buttonLabel' | 'errors' | 'success' | 'editorApiRef'
>

const initialState: SubscribeState = { status: 'idle' }

const PREVIEW_ORDER: readonly SubscribeStatus[] = [
  'idle',
  'invalid',
  'duplicate',
  'success',
]

function nextPreview(current: SubscribeStatus): SubscribeStatus {
  return (
    PREVIEW_ORDER[
      (PREVIEW_ORDER.indexOf(current) + 1) % PREVIEW_ORDER.length
    ] ?? 'idle'
  )
}

function useNewsletterPreview(editorApiRef: NewsletterProps['editorApiRef']) {
  const [preview, setPreview] = useState<SubscribeStatus>('idle')
  useImperativeHandle(
    editorApiRef,
    () => ({
      cycleState: () => setPreview(nextPreview),
      previewState: () => preview,
    }),
    [preview],
  )
  return preview
}

function NewsletterSuccess({ title, text }: NewsletterProps['success']) {
  return (
    <div className="motion-preset-slide-down motion-duration-400">
      <div className="font-display text-2xl leading-[1.3] text-navy">
        {title}
      </div>
      <div className="mt-2.5 text-sm leading-[1.6] font-medium text-slate-muted">
        {text}
      </div>
    </div>
  )
}

export function NewsletterForm({
  placeholder,
  buttonLabel,
  errors,
  success,
  editorApiRef,
}: NewsletterFormProps) {
  const [state, formAction, pending] = useActionState(subscribe, initialState)
  const preview = useNewsletterPreview(editorApiRef)
  const status = preview === 'idle' ? state.status : preview
  if (status === 'success') return <NewsletterSuccess {...success} />

  const messages: Partial<Record<SubscribeStatus, ReactNode>> = {
    invalid: errors.invalid,
    duplicate: errors.duplicate,
  }
  const message = messages[status]

  return (
    <>
      <form
        action={formAction}
        noValidate
        className="flex flex-wrap justify-center gap-3.5"
      >
        <input
          type="email"
          name="email"
          placeholder={placeholder}
          defaultValue={state.email}
          aria-invalid={Boolean(message)}
          className="flex-[1_1_280px] rounded-none border-0 border-b border-navy/40 bg-transparent px-1 py-[15px] text-[15px] font-medium text-navy outline-none placeholder:text-navy/45 aria-invalid:border-clay"
        />
        <button
          type="submit"
          disabled={pending}
          className="bg-navy px-[30px] py-[17px] text-xs font-bold tracking-[0.14em] text-sand uppercase transition-colors hover:bg-gold disabled:opacity-60"
        >
          {buttonLabel}
        </button>
      </form>
      {message && (
        <div
          role="alert"
          className="mt-3.5 text-[12.5px] font-medium text-clay"
        >
          {message}
        </div>
      )}
    </>
  )
}
