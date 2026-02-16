'use client'

import { useCallback, useRef } from 'react'
import {
  SyntheticInputControl,
  type SyntheticInputControlProps,
} from '../field/synthetic-input-control'
import { ColorPicker, type ColorPickerProps } from './color-picker'
import type { ColorPreset, ExtractPresetValue } from './preset-colors'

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
    >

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

  return (
    <SyntheticInputControl<ExtractPresetValue<TPreset>>
      {...controlProps}
      render={(props) => (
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
          onBlur={() => {
            if (!isOpenRef.current) props.onBlur()
          }}
        />
      )}
    />
  )
}
