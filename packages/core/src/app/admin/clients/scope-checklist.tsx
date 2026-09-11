'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import { scopeMessages } from '#app/auth/authorize-app/authorize-app-screen.lang.js'
import { ALL_OAUTH_SCOPES } from '#auth-actions'
import { createCustomField } from '#schema'
import { Checkbox } from '#ui/form/checkbox'
import {
  type CustomControlProps,
  defineCustomControls,
} from '#ui/form/json-form'

import styles from '../styles.module.css'

const MACHINE_SCOPES = ALL_OAUTH_SCOPES.filter(
  (scope) => scope !== 'user:manage',
)

function ScopeChecklist({
  value,
  onChange,
  disabled,
  readOnly,
}: CustomControlProps<string[]>) {
  const intl = useIntl()
  const selected = useMemo(() => value ?? [], [value])
  const toggle = useCallback(
    (scope: string, checked: boolean) =>
      onChange(
        checked
          ? [...selected, scope]
          : selected.filter((entry) => entry !== scope),
      ),
    [selected, onChange],
  )
  return (
    <div className={styles['stack']}>
      {MACHINE_SCOPES.map((scope) => (
        <ScopeOption
          key={scope}
          scope={scope}
          label={
            scopeMessages[scope]
              ? intl.formatMessage(scopeMessages[scope])
              : scope
          }
          checked={selected.includes(scope)}
          disabled={disabled || readOnly}
          onToggle={toggle}
        />
      ))}
    </div>
  )
}

interface ScopeOptionProps {
  scope: string
  label: string
  checked: boolean
  disabled?: boolean
  onToggle: (scope: string, checked: boolean) => void
}

function ScopeOption({
  scope,
  label,
  checked,
  disabled,
  onToggle,
}: ScopeOptionProps) {
  const handleChange = useCallback(
    (next: boolean) => onToggle(scope, next),
    [scope, onToggle],
  )
  return (
    <Checkbox
      label={`${label} (${scope})`}
      checked={checked}
      disabled={disabled}
      onCheckedChange={handleChange}
    />
  )
}

export const clientControls = defineCustomControls({ scopes: ScopeChecklist })

export const clientCustomField = createCustomField<typeof clientControls>()
