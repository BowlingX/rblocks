'use client';

import { useCallback, useRef } from 'react';
import {
  SyntheticInputControl,
  type SyntheticInputControlProps,
} from '../field/synthetic-input-control';
import { ColorPicker, type ColorPickerProps } from './color-picker';

export type ColorPickerInputProps = Pick<
  ColorPickerProps,
  | 'placeholder'
  | 'clearable'
  | 'presets'
  | 'format'
  | 'presetsOnly'
  | 'className'
> &
  Omit<SyntheticInputControlProps, 'render' | 'className'>;

export function ColorPickerInput({
  placeholder,
  clearable,
  presets,
  format,
  presetsOnly,
  className,
  ...controlProps
}: ColorPickerInputProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isOpenRef = useRef(false);

  const handleOpenChange = useCallback((open: boolean) => {
    isOpenRef.current = open;
  }, []);

  const handleClear = useCallback(() => {
    triggerRef.current?.focus();
  }, []);

  return (
    <SyntheticInputControl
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
            if (!isOpenRef.current) props.onBlur();
          }}
        />
      )}
    />
  );
}
