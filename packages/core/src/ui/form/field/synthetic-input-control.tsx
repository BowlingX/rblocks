'use client'

import {
  type ComponentProps,
  type HTMLProps,
  type ReactElement,
  useCallback,
  useRef,
} from 'react'

import { Field as BaseField } from '@base-ui/react/field'
import { useRender, type ComponentRenderFn } from '@base-ui/react/use-render'

import { setNativeInputValue } from '#ui/form/set-native-input-value.js'
import { mergeRefs } from '#utils/merge-refs.js'

import styles from './styles.module.css'

export interface SyntheticInputControlRenderProps<
  V extends string = string,
> extends Pick<
  ComponentProps<'input'>,
  'id' | 'disabled' | 'aria-labelledby' | 'aria-describedby'
> {
  value: V | undefined
  defaultValue: V
  onChange: (value: V) => void
  onFocus: () => void
  onBlur: () => void
}

export interface SyntheticInputControlProps<
  V extends string = string,
> extends Omit<BaseField.Control.Props, 'render' | 'onChange' | 'children'> {
  render:
    | ReactElement
    | ((props: SyntheticInputControlRenderProps<V>) => ReactElement)
  className?: string
}

interface ControlRenderProps extends HTMLProps<HTMLInputElement> {
  value?: string
  defaultValue?: string
  disabled?: boolean
}

function SyntheticInputControlInner<V extends string = string>({
  renderProps,
  render,
}: {
  renderProps: ControlRenderProps
  render: SyntheticInputControlProps<V>['render']
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  const {
    id,
    ref,
    value,
    defaultValue,
    disabled,
    name,
    onKeyDown: onInputKeyDown,
    onChange: onInputChange,
    onBlur: onInputBlur,
    onFocus: onInputFocus,
    required,
    ...inputProps
  } = renderProps
  const normalizedDefaultValue =
    typeof value === 'string'
      ? undefined
      : typeof defaultValue === 'string'
        ? defaultValue
        : ''

  const onChange = useCallback((newValue: string) => {
    if (inputRef.current) {
      setNativeInputValue(inputRef.current, newValue)
    }
  }, [])

  const onFocus = useCallback(() => {
    inputRef.current?.dispatchEvent(
      new FocusEvent('focusin', { bubbles: true }),
    )
  }, [])

  const onBlur = useCallback(() => {
    inputRef.current?.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true }),
    )
  }, [])

  const renderElement = useRender({
    render: render as useRender.RenderProp,
    props: {
      ...inputProps,
      id,
      value: value as V | undefined,
      defaultValue: normalizedDefaultValue,
      disabled,
      onChange,
      onFocus,
      onBlur,
    },
    defaultTagName: 'div',
  })

  return (
    <>
      {/* oxlint-disable-next-line react-doctor/no-uncontrolled-input -- normalizedDefaultValue is undefined whenever value is set */}
      <input
        onBlur={onInputBlur}
        onChange={onInputChange}
        onFocus={onInputFocus}
        onKeyDown={onInputKeyDown}
        name={name}
        disabled={disabled}
        required={required}
        value={value}
        defaultValue={normalizedDefaultValue}
        ref={mergeRefs(inputRef, ref)}
        aria-hidden
        tabIndex={-1}
        className={styles['hiddenInput']}
      />
      {renderElement}
    </>
  )
}

export function SyntheticInputControl<V extends string = string>({
  render,
  ...controlProps
}: SyntheticInputControlProps<V>) {
  const renderControl = useCallback<
    ComponentRenderFn<HTMLProps<HTMLInputElement>, BaseField.Control.State>
  >(
    (renderProps) => (
      <SyntheticInputControlInner<V>
        renderProps={renderProps as ControlRenderProps}
        render={render}
      />
    ),
    [render],
  )
  return <BaseField.Control {...controlProps} render={renderControl} />
}
