'use client'

import { Suspense, useCallback, useId, useMemo, useState } from 'react'

import { cx } from 'cva'
import { Eye } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AppLocale } from '#app/intl/locales/index.js'
import type { PreviewContext, PreviewPosition } from '#preview'

import { Button } from '#ui/button'
import { Panel, framelessPanels } from '#ui/panel'
import { Popover, type PopoverProps } from '#ui/popover'
import { Text } from '#ui/text'

import { usePreviewDocument } from '../../preview/client/document.js'
import { messages } from './site-preview-controls.lang.js'
import { SitePreviewForm } from './site-preview-form.js'
import { PreviewSettings } from './site-preview-settings.js'
import { SitePreviewShell } from './site-preview-shell.js'
import styles from './site-preview.module.css'

export interface PreviewControlsProps {
  action: string
  /** Browser-facing Better Auth base URL, used to renew through the editor's login. */
  authUrl?: string
  context: PreviewContext | null
  position?: PreviewPosition
  locale?: AppLocale
  labels?: Partial<Record<keyof typeof messages, string>>
}

function Controls({
  action,
  authUrl,
  context,
  position = 'bottom-right',
  labels,
}: PreviewControlsProps) {
  const intl = useIntl()
  const document = usePreviewDocument()
  const label = useCallback(
    (key: keyof typeof messages) =>
      labels?.[key] ?? intl.formatMessage(messages[key]),
    [intl, labels],
  )
  const [open, setOpen] = useState(false)
  const [settingsKey, setSettingsKey] = useState(0)
  const [timezone, setTimezone] = useState('')
  const onOpenChange = useCallback((nextOpen: boolean) => {
    if (nextOpen) {
      // Reset edits even when reopening during the popover's closing animation.
      setSettingsKey((previous) => previous + 1)
      setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone)
    }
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

  const title = label(context ? 'preview' : 'expired')
  const popupProps = useMemo(
    () => ({
      className: cx(styles['popup'], framelessPanels),
      'aria-label': title,
    }),
    [title],
  )

  return (
    <aside
      aria-label={label('preview')}
      className={styles['toolbar']}
      data-position={position}
    >
      <Popover
        open={open}
        onOpenChange={onOpenChange}
        positionerProps={positionerProps}
        renderTrigger={
          <Button size="sm" variant="primary" startIcon={<Eye />} />
        }
        triggerContent={
          <span className={styles['summary']}>
            {title}
            {context && document ? ` · ${document.variantName}` : ''}
          </span>
        }
        popupProps={popupProps}
      >
        <PreviewPanel
          action={action}
          authUrl={authUrl}
          context={context}
          title={title}
          label={label}
          settingsKey={settingsKey}
          timezone={timezone}
        />
      </Popover>
    </aside>
  )
}

function PreviewPanel({
  action,
  authUrl,
  context,
  title,
  label,
  settingsKey,
  timezone,
}: Pick<PreviewControlsProps, 'action' | 'authUrl' | 'context'> & {
  title: string
  label: (key: keyof typeof messages) => string
  settingsKey: number
  timezone: string
}) {
  const document = usePreviewDocument()
  const exitId = useId()
  const exit = (
    <Button type="submit" form={exitId} size="sm" className={styles['exit']}>
      {label('exit')}
    </Button>
  )
  const header = (
    <Panel.Header
      title={
        context && document ? (
          <PreviewStatus context={context} label={label} />
        ) : (
          title
        )
      }
    />
  )
  return (
    <>
      {context ? (
        <PreviewSettings
          key={`${settingsKey}:${document?.documentId ?? ''}:${document?.variantId ?? ''}`}
          action={action}
          authUrl={authUrl}
          context={context}
          document={document}
          timezone={timezone}
          label={label}
          header={header}
          exit={exit}
          notice={<PreviewNotice context={context} label={label} />}
        />
      ) : (
        <Panel.Root>
          {header}
          <Panel.Body>
            <Text>{label('reopen')}</Text>
          </Panel.Body>
          <Panel.Footer>{exit}</Panel.Footer>
        </Panel.Root>
      )}
      <SitePreviewForm action={action} id={exitId} hidden>
        <input type="hidden" name="action" value="exit" />
      </SitePreviewForm>
    </>
  )
}

type StatusProps = {
  context: PreviewContext
  label: (key: keyof typeof messages) => string
}

function PreviewStatus({ context, label }: StatusProps) {
  const document = usePreviewDocument()
  if (!document) return null
  const pinned = context.variants.includes(document.variantId)
  return (
    <span className={styles['headerStatus']}>
      <span>
        {label('renderedVariant')}: <strong>{document.variantName}</strong>
      </span>
      <span className={styles['hint']}>
        {label(pinned ? 'pinned' : 'scheduled')}
      </span>
    </span>
  )
}

function PreviewNotice({ context, label }: StatusProps) {
  const document = usePreviewDocument()
  const ownIds = new Set(document?.variants.map(({ id }) => id))
  const hasOtherPins = context.variants.some((id) => !ownIds.has(id))
  return (
    <>
      {document ? null : (
        <p className={styles['hint']}>{label('noDocument')}</p>
      )}
      {hasOtherPins ? (
        <p className={styles['hint']}>{label('otherPins')}</p>
      ) : null}
    </>
  )
}

export function PreviewControls(props: PreviewControlsProps) {
  return (
    <Suspense fallback={null}>
      <SitePreviewShell locale={props.locale}>
        <Controls {...props} />
      </SitePreviewShell>
    </Suspense>
  )
}
