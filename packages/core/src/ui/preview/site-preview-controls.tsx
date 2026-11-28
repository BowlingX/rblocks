'use client'

import {
  type ReactNode,
  Suspense,
  useCallback,
  useId,
  useMemo,
  useState,
} from 'react'

import { cx } from 'cva'
import { Eye, X } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AppLocale } from '#app/intl/locales/index.js'
import type {
  PreviewContext,
  PreviewDocumentInfo,
  PreviewPosition,
  PreviewStatus,
} from '#preview'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { framelessPanels } from '#ui/panel'
import { Popover, type PopoverProps } from '#ui/popover'
import { truncate } from '#ui/shared/truncate.js'

import type { PreviewLabel } from './preview-selection-schema.js'

import { messages } from './site-preview-controls.lang.js'
import { SitePreviewForm } from './site-preview-form.js'
import { PreviewSettings } from './site-preview-settings.js'
import { SitePreviewShell } from './site-preview-shell.js'
import styles from './site-preview.module.css'
import { usePreviewControls } from './use-preview-controls.js'

export interface PreviewControlsProps {
  action: string
  /** Browser-facing Better Auth base URL, used to renew through the editor's login. */
  authUrl: string
  /** Null once the session ended; the controls then renew it or end preview. */
  session: PreviewStatus | null
  position?: PreviewPosition
  /** Used until a session carries the editor's own language. */
  locale?: AppLocale
  labels?: Partial<Record<keyof typeof messages, string>>
}

interface ControlProps {
  action: string
  apply: (data: FormData) => Promise<void>
  context: PreviewContext
  label: PreviewLabel
}

function Toolbar({
  position = 'bottom-right',
  label,
  children,
}: {
  position?: PreviewPosition
  label: PreviewLabel
  children: ReactNode
}) {
  return (
    <aside
      aria-label={label('preview')}
      className={styles['toolbar']}
      data-position={position}
    >
      {children}
    </aside>
  )
}

function Controls({
  position = 'bottom-right',
  document,
  ...props
}: ControlProps & {
  position?: PreviewPosition
  document: PreviewDocumentInfo | null
}) {
  const [open, setOpen] = useState(false)
  const [settingsKey, setSettingsKey] = useState(0)
  const onOpenChange = useCallback((nextOpen: boolean) => {
    if (nextOpen) setSettingsKey((previous) => previous + 1)
    setOpen(nextOpen)
  }, [])
  const positionerProps = useMemo<PopoverProps['positionerProps']>(
    () => ({
      positionMethod: 'fixed',
      side: position.startsWith('top') ? 'bottom' : 'top',
      align: position.endsWith('left') ? 'start' : 'end',
    }),
    [position],
  )

  const title = props.label('preview')
  const popupProps = useMemo(
    () => ({
      className: cx(styles['popup'], framelessPanels),
      'aria-label': title,
    }),
    [title],
  )

  return (
    <Toolbar position={position} label={props.label}>
      <Popover
        open={open}
        onOpenChange={onOpenChange}
        positionerProps={positionerProps}
        renderTrigger={
          <Button size="sm" variant="primary" startIcon={<Eye />} />
        }
        triggerContent={
          <span className={cx(truncate(), styles['summary'])}>
            {title}
            {document ? ` · ${document.variantName}` : ''}
          </span>
        }
        popupProps={popupProps}
      >
        <PreviewPanel
          key={`${settingsKey}:${document?.documentId ?? ''}:${document?.variantId ?? ''}`}
          {...props}
          document={document}
        />
      </Popover>
    </Toolbar>
  )
}

function PreviewPanel({
  document,
  ...props
}: ControlProps & { document: PreviewDocumentInfo | null }) {
  const exitId = useId()
  const exit = (
    <Button type="submit" form={exitId} size="sm" className={styles['exit']}>
      {props.label('exit')}
    </Button>
  )
  return (
    <>
      <PreviewSettings {...props} document={document} exit={exit} />
      <SitePreviewForm action={props.action} id={exitId} hidden>
        <input type="hidden" name="action" value="exit" />
      </SitePreviewForm>
    </>
  )
}

function EndedNotice({
  position,
  label,
}: {
  position?: PreviewPosition
  label: PreviewLabel
}) {
  const [open, setOpen] = useState(true)
  const close = useCallback(() => setOpen(false), [])
  if (!open) return null
  return (
    <Toolbar position={position} label={label}>
      <Alert
        title={label('ended')}
        action={
          <Button
            size="sm"
            variant="ghost"
            startIcon={<X />}
            aria-label={label('close')}
            onClick={close}
          />
        }
      >
        {label('reopen')}
      </Alert>
    </Toolbar>
  )
}

function RenewedControls({
  action,
  authUrl,
  session,
  labels,
  position,
}: Omit<PreviewControlsProps, 'locale'>) {
  const intl = useIntl()
  const label = useCallback<PreviewLabel>(
    (key) => labels?.[key] ?? intl.formatMessage(messages[key]),
    [intl, labels],
  )
  const controls = usePreviewControls(action, authUrl, session)
  if (controls.ended) return <EndedNotice position={position} label={label} />
  if (!session) return null
  return (
    <Controls
      action={action}
      apply={controls.apply}
      context={session.context}
      document={controls.document}
      label={label}
      position={position}
    />
  )
}

export function PreviewControls({ locale, ...props }: PreviewControlsProps) {
  return (
    <Suspense fallback={null}>
      <SitePreviewShell
        locale={locale}
        preferences={props.session?.preferences}
      >
        <RenewedControls {...props} />
      </SitePreviewShell>
    </Suspense>
  )
}
