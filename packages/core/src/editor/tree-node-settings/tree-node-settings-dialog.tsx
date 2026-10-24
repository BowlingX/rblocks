'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type IntlShape, useIntl } from 'react-intl'

import type { TreeNodeSettings } from '#cms/tree-core'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { ErrorCode } from '#errors'
import {
  type FormDialogFrameProps,
  SubjectFormDialog,
  type SubjectFormProps,
} from '#ui/form/form-dialog'
import {
  CustomControlProvider,
  JsonForm,
  useErrorSchema,
  useFormSubmit,
  useJsonFormState,
} from '#ui/form/json-form'

import { treeIconControls } from './tree-icon-control.js'
import {
  buildTreeNodeSettingsDefinition,
  type SlugMode,
  type TreeNodeSettingsFormData,
} from './tree-node-settings-schema.js'
import { messages } from './tree-node-settings.lang.js'

export interface TreeNodeSettingsSubject {
  nodeId: string
  /** Row label shown in the title. */
  label: string
  name: string
  slug: string | null
  icon: string | null
  slugMode: SlugMode
  /** Slug path of the parent the slug is appended to; empty at the root. */
  slugPrefix: string
}

type SaveSettings = (
  nodeId: string,
  settings: TreeNodeSettings,
) => Promise<unknown>

const FIELD_BY_CODE = {
  [ErrorCode.SlugConflict]: 'slug',
  [ErrorCode.InvalidSlug]: 'slug',
  [ErrorCode.HomepageNesting]: 'slug',
  [ErrorCode.FolderNameConflict]: 'name',
}

interface TreeNodeSettingsFormProps extends SubjectFormProps<TreeNodeSettingsSubject> {
  onSave: SaveSettings
}

function TreeNodeSettingsForm({
  subject,
  title,
  onClose,
  onSave,
}: TreeNodeSettingsFormProps) {
  const intl = useIntl()
  const { slugMode, slugPrefix } = subject
  const schemaProps = useFormSchemaProps(
    useCallback(
      (shape: IntlShape) =>
        buildTreeNodeSettingsDefinition(shape, slugMode, slugPrefix),
      [slugMode, slugPrefix],
    ),
  )
  const toErrorSchema = useErrorSchema(FIELD_BY_CODE)
  const initial = useMemo<TreeNodeSettingsFormData>(
    () => ({
      name: subject.name,
      icon: subject.icon ?? undefined,
      ...(slugMode === 'none' ? {} : { slug: subject.slug ?? '' }),
    }),
    [subject, slugMode],
  )
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useFormSubmit(toErrorSchema)
  const { formData, handleChange } = useJsonFormState(initial, clearExtraErrors)

  const handleSubmit = useCallback(
    async (event: IChangeEvent<TreeNodeSettingsFormData>) => {
      const data = event.formData
      if (!data) return
      const saved = await submit(() =>
        onSave(subject.nodeId, {
          name: data.name.trim(),
          slug: slugMode === 'none' ? null : (data.slug ?? ''),
          icon: data.icon || null,
        }),
      )
      if (saved) onClose()
    },
    [submit, onSave, subject.nodeId, slugMode, onClose],
  )

  return (
    <CustomControlProvider controls={treeIconControls}>
      <JsonForm<TreeNodeSettingsFormData>
        title={title}
        aria-label={title}
        schema={schemaProps.jsonSchema}
        uiSchema={schemaProps.uiSchema}
        validator={schemaProps.validator}
        formData={formData}
        extraErrors={extraErrors}
        onChange={handleChange}
        onSubmit={handleSubmit}
      >
        <FormActions
          panel
          submitting={submitting}
          label={intl.formatMessage(messages.save)}
          submittingLabel={intl.formatMessage(messages.saving)}
          onCancel={onClose}
        />
      </JsonForm>
    </CustomControlProvider>
  )
}

export interface TreeNodeSettingsDialogProps extends FormDialogFrameProps {
  subject: TreeNodeSettingsSubject | null
  onSave: SaveSettings
}

const subjectLabel = (subject: TreeNodeSettingsSubject) => subject.label

const subjectNodeId = (subject: TreeNodeSettingsSubject) => subject.nodeId

/** Edits the name, slug and icon of a tree node. */
export function TreeNodeSettingsDialog({
  subject,
  onSave,
  ...frame
}: TreeNodeSettingsDialogProps) {
  return (
    <SubjectFormDialog
      {...frame}
      subject={subject}
      title={messages.title}
      name={subjectLabel}
      subjectKey={subjectNodeId}
    >
      {(form) => <TreeNodeSettingsForm {...form} onSave={onSave} />}
    </SubjectFormDialog>
  )
}
