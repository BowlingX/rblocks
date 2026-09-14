'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useMutation, useQuery } from '@apollo/client/react'
import { cx } from 'cva'
import { isEqual } from 'es-toolkit'
import { type IntlShape, type MessageDescriptor, useIntl } from 'react-intl'

import type {
  AuthSettingsRowFragment,
  PasswordSignInBlocker,
} from '#gql/graphql.js'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useActionToast } from '#errors/use-action-toast.js'
import { useFragment } from '#gql/fragment-masking.js'
import { type PropsOf, defineComponent, field } from '#schema'
import { Alert } from '#ui/alert'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'

import layout from '../admin-layout.module.css'
import {
  AdminAuthSettingsQuery,
  AuthSettingsRowFragment as SettingsFragment,
  UpdateAuthSettingsMutation,
} from '../operations.js'
import styles from './login-settings-section.module.css'
import { messages } from './login-settings.lang.js'

const BLOCKER_MESSAGES: Record<PasswordSignInBlocker, MessageDescriptor> = {
  no_enabled_provider: messages.blockerNoProvider,
  no_admin_with_external_account: messages.blockerNoAdmin,
}

interface SettingsGuards {
  /** The acting admin holds a factor of their own. */
  canEnforce: boolean
  /** Switching password sign-in off would lock everyone out. */
  passwordLocked: boolean
}

function createLoginSettingsDefinition(
  intl: IntlShape,
  { canEnforce, passwordLocked }: SettingsGuards,
) {
  return defineComponent({
    type: 'loginSettings',
    props: field.object({
      passwordSignInEnabled: field.boolean({
        widget: 'switch',
        labelPosition: 'top',
        readonly: passwordLocked,
        label: intl.formatMessage(messages.passwordLabel),
        description: intl.formatMessage(messages.passwordDescription),
      }),
      passkeySignInEnabled: field.boolean({
        widget: 'switch',
        labelPosition: 'top',
        label: intl.formatMessage(messages.passkeyLabel),
        description: intl.formatMessage(messages.passkeyDescription),
      }),
      secondFactorRequired: field.boolean({
        widget: 'switch',
        labelPosition: 'top',
        readonly: !canEnforce,
        label: intl.formatMessage(messages.secondFactorLabel),
        description: intl.formatMessage(messages.secondFactorDescription),
      }),
    }),
  })
}

export type LoginSettingsValues = PropsOf<
  ReturnType<typeof createLoginSettingsDefinition>
>

export interface LoginSettingsFormProps {
  settings: AuthSettingsRowFragment
  saving: boolean
  onSave: (values: LoginSettingsValues) => Promise<void>
}

function settingsValues(
  settings: AuthSettingsRowFragment,
): LoginSettingsValues {
  return {
    passwordSignInEnabled: settings.passwordSignInEnabled ?? true,
    passkeySignInEnabled: settings.passkeySignInEnabled ?? true,
    secondFactorRequired: settings.secondFactorRequired ?? false,
  }
}

export function LoginSettingsForm({
  settings,
  saving,
  onSave,
}: LoginSettingsFormProps) {
  const intl = useIntl()
  const canEnforce = settings.canRequireSecondFactor ?? false
  const initial = useMemo(() => settingsValues(settings), [settings])
  const blockers = useCompactNodes(settings.passwordSignInBlockers)
  const passwordLocked = blockers.length > 0 && initial.passwordSignInEnabled
  const schemaProps = useFormSchemaProps(
    useCallback(
      (shape: IntlShape) =>
        createLoginSettingsDefinition(shape, { canEnforce, passwordLocked }),
      [canEnforce, passwordLocked],
    ),
  )
  const { formData, handleChange, formKey } = useJsonFormState(initial)

  const handleSubmit = useCallback(
    (event: IChangeEvent<LoginSettingsValues>) => {
      if (!event.formData) return
      return onSave(event.formData)
    },
    [onSave],
  )

  return (
    <div className={cx(layout['section'], layout['flush'])}>
      {passwordLocked ? (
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
      {canEnforce ? null : (
        <Alert variant="info" layout="banner">
          {intl.formatMessage(messages.secondFactorSelfFirst)}
        </Alert>
      )}
      <div className={styles['narrow']}>
        <JsonForm<LoginSettingsValues>
          key={formKey}
          plain
          title={intl.formatMessage(messages.title)}
          aria-label={intl.formatMessage(messages.title)}
          schema={schemaProps.jsonSchema}
          uiSchema={schemaProps.uiSchema}
          validator={schemaProps.validator}
          formData={formData}
          onChange={handleChange}
          onSubmit={handleSubmit}
        >
          <FormActions
            align="start"
            submitting={saving}
            disabled={isEqual(formData, initial)}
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
  const run = useActionToast(messages.failed)
  const { data } = useQuery(AdminAuthSettingsQuery, {
    fetchPolicy: 'cache-and-network',
  })
  const settings = useFragment(SettingsFragment, data?.currentAuthSettings)
  const [update, { loading }] = useMutation(UpdateAuthSettingsMutation, {
    refetchQueries: [{ query: AdminAuthSettingsQuery }],
  })

  const save = useCallback(
    (values: LoginSettingsValues) =>
      run(
        () =>
          update({
            variables: {
              passwordSignIn: values.passwordSignInEnabled,
              secondFactor: values.secondFactorRequired,
              passkeySignIn: values.passkeySignInEnabled,
            },
          }),
        intl.formatMessage(messages.saved),
      ),
    [run, update, intl],
  )

  if (!settings) return null
  return (
    <LoginSettingsForm settings={settings} saving={loading} onSave={save} />
  )
}
