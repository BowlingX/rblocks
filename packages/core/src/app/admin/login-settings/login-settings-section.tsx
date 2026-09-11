'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useMutation, useQuery } from '@apollo/client/react'
import { cx } from 'cva'
import { type IntlShape, useIntl } from 'react-intl'

import type {
  AuthSettingsRowFragment,
  PasswordSignInBlocker,
} from '#gql/graphql.js'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { useFragment } from '#gql/fragment-masking.js'
import { type PropsOf, defineComponent, field } from '#schema'
import { Alert } from '#ui/alert'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'
import { useToast } from '#ui/toast'

import {
  AdminAuthSettingsQuery,
  AuthSettingsRowFragment as SettingsFragment,
  UpdateAuthSettingsMutation,
} from '../operations.js'
import styles from '../styles.module.css'
import { useFailureToast } from '../use-failure-toast.js'
import { messages } from './login-settings.lang.js'

const BLOCKER_MESSAGES: Record<
  PasswordSignInBlocker,
  typeof messages.blockerNoProvider
> = {
  no_enabled_provider: messages.blockerNoProvider,
  no_admin_with_external_account: messages.blockerNoAdmin,
}

function createLoginSettingsDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'loginSettings',
    props: field.object({
      passwordSignInEnabled: field.boolean({
        widget: 'switch',
        labelPosition: 'top',
        label: intl.formatMessage(messages.passwordLabel),
        description: intl.formatMessage(messages.passwordDescription),
      }),
    }),
  })
}

type LoginSettingsFormData = PropsOf<
  ReturnType<typeof createLoginSettingsDefinition>
>

export interface LoginSettingsFormProps {
  settings: AuthSettingsRowFragment
  saving: boolean
  onSave: (passwordSignInEnabled: boolean) => Promise<void>
}

export function LoginSettingsForm({
  settings,
  saving,
  onSave,
}: LoginSettingsFormProps) {
  const intl = useIntl()
  const schemaProps = useFormSchemaProps(createLoginSettingsDefinition)
  const initial = useMemo<LoginSettingsFormData>(
    () => ({ passwordSignInEnabled: settings.passwordSignInEnabled ?? true }),
    [settings.passwordSignInEnabled],
  )
  const { formData, handleChange, formKey } = useJsonFormState(initial)
  const blockers = useMemo(
    () =>
      (settings.passwordSignInBlockers ?? []).filter(
        (blocker): blocker is PasswordSignInBlocker => blocker !== null,
      ),
    [settings.passwordSignInBlockers],
  )
  const locked = blockers.length > 0 && (settings.passwordSignInEnabled ?? true)
  const dirty = formData.passwordSignInEnabled !== initial.passwordSignInEnabled

  const handleSubmit = useCallback(
    (event: IChangeEvent<LoginSettingsFormData>) => {
      if (!event.formData) return
      return onSave(event.formData.passwordSignInEnabled)
    },
    [onSave],
  )

  return (
    <div className={cx(styles['section'], styles['flush'])}>
      {locked ? (
        <Alert
          variant="warning"
          layout="banner"
          title={intl.formatMessage(messages.blockedTitle)}
        >
          <ul>
            {blockers.map((blocker) => (
              <li key={blocker}>
                {intl.formatMessage(BLOCKER_MESSAGES[blocker])}
              </li>
            ))}
          </ul>
        </Alert>
      ) : null}
      <div className={styles['narrow']}>
        <JsonForm<LoginSettingsFormData>
          key={formKey}
          plain
          title={intl.formatMessage(messages.title)}
          aria-label={intl.formatMessage(messages.title)}
          schema={schemaProps.jsonSchema}
          uiSchema={schemaProps.uiSchema}
          validator={schemaProps.validator}
          formData={formData}
          readonly={locked}
          onChange={handleChange}
          onSubmit={handleSubmit}
        >
          <FormActions
            align="start"
            submitting={saving}
            disabled={!dirty}
            label={intl.formatMessage(messages.save)}
            submittingLabel={intl.formatMessage(messages.saving)}
          />
        </JsonForm>
      </div>
    </div>
  )
}

export function LoginSettingsSection() {
  const intl = useIntl()
  const toast = useToast()
  const fail = useFailureToast(messages.failed)
  const { data } = useQuery(AdminAuthSettingsQuery, {
    fetchPolicy: 'cache-and-network',
  })
  const settings = useFragment(SettingsFragment, data?.currentAuthSettings)
  const [update, { loading }] = useMutation(UpdateAuthSettingsMutation, {
    refetchQueries: [{ query: AdminAuthSettingsQuery }],
  })

  const save = useCallback(
    async (passwordSignInEnabled: boolean) => {
      try {
        await update({ variables: { enabled: passwordSignInEnabled } })
        toast.add({
          title: intl.formatMessage(messages.saved),
          type: 'success',
        })
      } catch (error) {
        fail(error)
      }
    },
    [update, toast, intl, fail],
  )

  if (!settings) return null
  return (
    <LoginSettingsForm settings={settings} saving={loading} onSave={save} />
  )
}
