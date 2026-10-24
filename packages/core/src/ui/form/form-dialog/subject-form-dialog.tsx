'use client'

import { Fragment, type ReactNode } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { FormDialog, type FormDialogFrameProps } from './form-dialog.js'

/** What the form inside a `SubjectFormDialog` receives. */
export interface SubjectFormProps<Subject> {
  subject: Subject
  /** The dialog's accessible name; the form shows it as its title. */
  title: string
  onClose: () => void
}

export interface SubjectFormDialogProps<Subject> extends FormDialogFrameProps {
  /** Null while the dialog closes; the form stays unmounted. */
  subject: Subject | null
  /** Formatted with the subject's `name`. */
  title: MessageDescriptor
  name: (subject: Subject) => string | null | undefined
  /** Remounts the form when another subject opens. */
  subjectKey: (subject: Subject) => string
  children: (form: SubjectFormProps<Subject>) => ReactNode
}

/** A `FormDialog` editing one subject at a time, titled after it. */
export function SubjectFormDialog<Subject>({
  subject,
  title,
  name,
  subjectKey,
  children,
  ...frame
}: SubjectFormDialogProps<Subject>) {
  const intl = useIntl()
  const label = intl.formatMessage(title, {
    name: subject === null ? '' : (name(subject) ?? ''),
  })
  return (
    <FormDialog {...frame} label={label}>
      {subject === null ? null : (
        <Fragment key={subjectKey(subject)}>
          {children({ subject, title: label, onClose: frame.onClose })}
        </Fragment>
      )}
    </FormDialog>
  )
}
