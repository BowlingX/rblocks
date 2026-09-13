'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import { scopeMessages } from '#app/auth/authorize-app/authorize-app-screen.lang.js'
import { APP_CLIENT_SCOPES, MACHINE_CLIENT_SCOPES } from '#auth-actions'
import { createCustomField } from '#schema'
import { Checkbox } from '#ui/form/checkbox'
import {
  type CustomControlProps,
  defineCustomControls,
} from '#ui/form/json-form'

import layout from '../admin-layout.module.css'
import { TagsControl } from '../tags-control.js'

function ScopeChecklist({
  value,
  onChange,
  disabled,
  readOnly,
  options,
  // `app` offers the identity and refresh scopes on top of the machine set.
}: CustomControlProps<string[], { app: boolean }>) {
  const intl = useIntl()
  const offered = options?.app ? APP_CLIENT_SCOPES : MACHINE_CLIENT_SCOPES
  const selected = useMemo(() => value ?? [], [value])
  const selectedScopes = useMemo(() => new Set(selected), [selected])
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
    <div className={layout['stack']}>
      {offered.map((scope) => (
        <ScopeOption
          key={scope}
          scope={scope}
          label={
            scopeMessages[scope]
              ? intl.formatMessage(scopeMessages[scope])
              : scope
          }
          checked={selectedScopes.has(scope)}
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

export const clientControls = defineCustomControls({
  scopes: ScopeChecklist,
  tags: TagsControl,
})

export const clientCustomField = createCustomField<typeof clientControls>()
