import { type FocusEvent, useCallback, useRef } from 'react'

import {
  ADDITIONAL_PROPERTY_FLAG,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  TranslatableString,
  type WrapIfAdditionalTemplateProps,
  buttonId,
} from '@rjsf/utils'
import { cx } from 'cva'

import { Input } from '#ui/form/input'

import styles from './wrap-if-additional-template.module.css'

/** Renders an entry of an object with free-form keys as one row: its key, its value and a remove button. */
export function WrapIfAdditionalTemplate<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: WrapIfAdditionalTemplateProps<T, S, F>) {
  const { id, label, schema, uiSchema, registry, classNames } = props
  const { disabled, readonly, onKeyRename, onRemoveProperty } = props
  const keyRef = useRef<HTMLInputElement>(null)
  // A rename remounts the row under its new key, so it waits until focus leaves the row.
  const renameOnLeave = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      if (event.currentTarget.contains(event.relatedTarget)) return
      const key = keyRef.current?.value
      if (key !== undefined && key !== label) onKeyRename(key)
    },
    [label, onKeyRename],
  )
  if (!(ADDITIONAL_PROPERTY_FLAG in schema)) {
    return <div className={classNames}>{props.children}</div>
  }
  const { RemoveButton } = registry.templates.ButtonTemplates
  return (
    <div className={cx(classNames, styles['row'])} onBlur={renameOnLeave}>
      <Input
        key={label}
        ref={keyRef}
        id={`${id}-key`}
        aria-label={registry.translateString(TranslatableString.KeyLabel, [
          label,
        ])}
        defaultValue={label}
        disabled={disabled || readonly}
      />
      {props.children}
      <RemoveButton
        id={buttonId(id, 'remove')}
        disabled={disabled || readonly}
        onClick={onRemoveProperty}
        uiSchema={uiSchema}
        registry={registry}
      />
    </div>
  )
}
