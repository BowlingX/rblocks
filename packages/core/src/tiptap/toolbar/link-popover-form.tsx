'use client'

import { type ReactNode, useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { ExternalLink, Unlink } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import type { RichTextAssetsMeta } from '#schema'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { useAssetRecord } from '#cms/assets/asset-records-context.js'
import { useAssetProxyBase } from '#cms/assets/proxy-context.jsx'
import { fieldControls } from '#fields/controls/asset-controls'
import { CustomControlProvider, JsonForm } from '#ui/form/json-form'
import { useJsonFormState } from '#ui/form/json-form/use-json-form-state.js'
import { IconButton } from '#ui/icon-button'
import { Tooltip } from '#ui/tooltip'

import type { LinkFormValues } from './link-mark-values.js'

import { buildLinkFormDefinition } from './link-form-schema.js'
import { previewHref } from './link-mark-values.js'
import { messages } from './link-popover-form.lang.js'

const LABELS = {
  add: { title: messages.addTitle, submit: messages.submitAdd },
  edit: { title: messages.editTitle, submit: messages.submitSave },
} as const

const UNLINK_ICON = <Unlink />
const OPEN_ICON = <ExternalLink />

function FooterAction({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  const triggerProps = useMemo(
    () => ({
      render: (
        <IconButton
          type="button"
          variant="ghost"
          size="sm"
          aria-label={label}
          disabled={disabled}
          onClick={onClick}
        />
      ),
    }),
    [label, disabled, onClick],
  )
  return (
    <Tooltip trigger={icon} triggerProps={triggerProps}>
      {label}
    </Tooltip>
  )
}

function LinkFormFooter({
  onRemove,
  onCancel,
  submitLabel,
  href,
}: {
  onRemove?: (() => void) | undefined
  onCancel?: (() => void) | undefined
  submitLabel: string
  href: string | null
}) {
  const intl = useIntl()
  const openLink = useCallback(() => {
    if (href) window.open(href, '_blank', 'noopener,noreferrer')
  }, [href])

  const leading = onRemove ? (
    <>
      <FooterAction
        icon={UNLINK_ICON}
        label={intl.formatMessage(messages.removeLink)}
        onClick={onRemove}
      />
      <FooterAction
        icon={OPEN_ICON}
        label={intl.formatMessage(messages.openLink)}
        onClick={openLink}
        disabled={href === null}
      />
    </>
  ) : null

  return (
    <FormActions
      panel
      leading={leading}
      label={submitLabel}
      onCancel={onCancel}
    />
  )
}

export interface LinkPopoverFormProps {
  assets?: RichTextAssetsMeta | null
  initialValues: LinkFormValues
  /** Whether the selection already carries a link, which adds the remove action. */
  editing?: boolean
  onSubmit: (values: LinkFormValues) => void
  onRemove?: () => void
  onCancel?: () => void
}

/**
 * The link picker's body: destination, then the shared options. Editor-free by
 * design, so it can be exercised on its own.
 */
export function LinkPopoverForm({
  assets,
  initialValues,
  editing = false,
  onSubmit,
  onRemove,
  onCancel,
}: LinkPopoverFormProps) {
  const intl = useIntl()
  const createSchema = useCallback(
    (schemaIntl: IntlShape) => buildLinkFormDefinition(schemaIntl, assets),
    [assets],
  )
  const schemaProps = useFormSchemaProps(createSchema)
  const { formData, handleChange, formKey } = useJsonFormState(initialValues)
  const proxyBase = useAssetProxyBase()
  const resolveDocumentHref = useOptionalWorkspaceConfig()?.resolveDocumentHref
  const { destination } = formData
  const assetVersion = useAssetRecord(
    destination.kind === 'asset' ? (destination.assetRef?.id ?? null) : null,
  )?.updatedAt

  const handleSubmit = useCallback(
    (event: IChangeEvent<LinkFormValues>) => {
      if (event.formData) onSubmit(event.formData)
    },
    [onSubmit],
  )

  const labels = LABELS[editing ? 'edit' : 'add']
  const title = intl.formatMessage(labels.title)

  return (
    <CustomControlProvider controls={fieldControls}>
      <JsonForm<LinkFormValues>
        key={formKey}
        title={title}
        aria-label={title}
        schema={schemaProps.jsonSchema}
        uiSchema={schemaProps.uiSchema}
        validator={schemaProps.validator}
        formData={formData}
        onChange={handleChange}
        onSubmit={handleSubmit}
      >
        <LinkFormFooter
          onRemove={editing ? onRemove : undefined}
          onCancel={onCancel}
          submitLabel={intl.formatMessage(labels.submit)}
          href={previewHref(formData, {
            proxyBase,
            assetVersion,
            resolveDocumentHref,
          })}
        />
      </JsonForm>
    </CustomControlProvider>
  )
}
