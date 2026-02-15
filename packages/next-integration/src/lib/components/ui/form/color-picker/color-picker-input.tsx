'use client';

import { Field as BaseField } from '@base-ui/react/field';
import { type HTMLProps, useCallback, useRef } from 'react';
import { mergeRefs } from '@/lib/utils/merge-refs';
import { ColorPicker, type ColorPickerProps } from './color-picker';
import styles from './styles.module.css';

export type ColorPickerInputProps = Pick<
  ColorPickerProps,
  'placeholder' | 'clearable' | 'presets' | 'format' | 'className'
> &
  Omit<BaseField.Control.Props, 'render' | 'onChange' | 'className'>;

const nativeValueSetter =
  typeof window !== 'undefined'
    ? Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    : undefined;

export function ColorPickerInput({
  placeholder,
  clearable,
  presets,
  format,
  className,
  ...controlProps
}: ColorPickerInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isOpenRef = useRef(false);

  const handleChange = useCallback((newValue: string) => {
    const input = inputRef.current;
    if (!input) return;
    nativeValueSetter?.call(input, newValue);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, []);

  const handleOpenChange = useCallback((open: boolean) => {
    isOpenRef.current = open;
  }, []);

  const handleBlur = useCallback(() => {
    if (!isOpenRef.current) {
      inputRef.current?.dispatchEvent(
        new FocusEvent('focusout', { bubbles: true }),
      );
    }
  }, []);

  const handleFocus = useCallback(() => {
    inputRef.current?.dispatchEvent(
      new FocusEvent('focusin', { bubbles: true }),
    );
  }, []);

  const handleClear = useCallback(() => {
    triggerRef.current?.focus();
  }, []);

  return (
    <BaseField.Control
      {...controlProps}
      render={(renderProps: HTMLProps<HTMLInputElement>) => {
        const {
          id,
          ref,
          defaultValue,
          value,
          'aria-labelledby': ariaLabelledBy,
          'aria-describedby': ariaDescribedBy,
          ...inputProps
        } = renderProps;
        const thisDefaultValue =
          typeof defaultValue === 'string' ? defaultValue : '';
        return (
          <>
            <input
              {...inputProps}
              value={value}
              defaultValue={thisDefaultValue}
              ref={mergeRefs(inputRef, ref)}
              aria-hidden
              tabIndex={-1}
              className={styles.hiddenInput}
            />
            <ColorPicker
              ref={triggerRef}
              placeholder={placeholder}
              clearable={clearable}
              presets={presets}
              format={format}
              className={className}
              disabled={controlProps.disabled}
              value={value as string | undefined}
              defaultValue={thisDefaultValue}
              onChange={handleChange}
              onOpenChange={handleOpenChange}
              onClear={handleClear}
              id={id}
              aria-labelledby={ariaLabelledBy}
              aria-describedby={ariaDescribedBy}
              onBlur={handleBlur}
              onFocus={handleFocus}
            />
          </>
        );
      }}
    />
  );
}
