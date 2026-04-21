'use client'

import { useCallback, useRef } from 'react'

import {
  SyntheticInputControl,
  type SyntheticInputControlProps,
  type SyntheticInputControlRenderProps,
} from '#ui/form/field'

import type { ColorPreset, ExtractPresetValue } from './preset-colors.js'

import { ColorPicker, type ColorPickerProps } from './color-picker.js'

export type ColorPickerInputProps<TPreset extends ColorPreset = ColorPreset> =
  Pick<
    ColorPickerProps<TPreset>,
    | 'placeholder'
    | 'clearable'
    | 'presets'
    | 'format'
    | 'presetsOnly'
    | 'className'
  > &
    Omit<
      SyntheticInputControlProps<ExtractPresetValue<TPreset>>,
      'render' | 'className'
    > & {
      onValueChange?: (value: ExtractPresetValue<TPreset>) => void
    }

export function ColorPickerInput<TPreset extends ColorPreset = ColorPreset>({
  placeholder,
  clearable,
  presets,
  format,
  presetsOnly,
  className,
  ...controlProps
}: ColorPickerInputProps<TPreset>) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const isOpenRef = useRef(false)

  const handleOpenChange = useCallback((open: boolean) => {
    isOpenRef.current = open
  }, [])

  const handleClear = useCallback(() => {
    triggerRef.current?.focus()
  }, [])

  const onBlurRef = useRef<(() => void) | null>(null)

  const handleBlur = useCallback(() => {
    if (!isOpenRef.current) onBlurRef.current?.()
  }, [])

  const renderColorPicker = useCallback(
    (props: SyntheticInputControlRenderProps<ExtractPresetValue<TPreset>>) => {
      onBlurRef.current = props.onBlur
      return (
        <ColorPicker
          {...props}
          ref={triggerRef}
          placeholder={placeholder}
          clearable={clearable}
          presets={presets}
          format={format}
          presetsOnly={presetsOnly}
          className={className}
          onOpenChange={handleOpenChange}
          onClear={handleClear}
          onBlur={handleBlur}
        />
      )
    },
    [
      placeholder,
      clearable,
      presets,
      format,
      presetsOnly,
      className,
      handleOpenChange,
      handleClear,
      handleBlur,
    ],
  )

  return (
    <SyntheticInputControl<ExtractPresetValue<TPreset>>
      {...controlProps}
      render={renderColorPicker}
    />
  )
}
