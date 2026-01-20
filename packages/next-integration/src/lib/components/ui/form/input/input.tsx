'use client';

import { Input as BaseInput } from '@base-ui/react/input';
import { XClose } from '@untitledui/icons/XClose';
import clsx from 'clsx';
import { type ReactNode, useCallback, useRef } from 'react';
import IconButton from '../../icon-button/icon-button';
import styles from './styles.module.css';

export interface InputProps extends BaseInput.Props {
  /** Element to display before the input (e.g., search icon) */
  startAdornment?: ReactNode;
  /** Element to display after the input (e.g., validation icon) */
  endAdornment?: ReactNode;
  /** Show a clear button when the input has a value */
  clearable?: boolean;
  /** Callback when clear button is clicked */
  onClear?: () => void;
  /** Wrapper class name for the container */
  wrapperClassName?: string;
}

export default function Input({
  className,
  wrapperClassName,
  startAdornment,
  endAdornment,
  clearable,
  onClear,
  value,
  defaultValue,
  ...rest
}: InputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClear = useCallback(() => {
    if (inputRef.current) {
      // Create a native input event to trigger onChange
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      nativeInputValueSetter?.call(inputRef.current, '');

      // Dispatch input event
      const event = new Event('input', { bubbles: true });
      inputRef.current.dispatchEvent(event);

      // Focus the input after clearing
      inputRef.current.focus();
    }
    onClear?.();
  }, [onClear]);

  // Determine if we should show the clear button
  const hasValue = value !== undefined ? Boolean(value) : Boolean(defaultValue);
  const showClear = clearable && hasValue;

  // If no wrapper elements, render simple input
  if (!startAdornment && !endAdornment && !clearable) {
    return (
      <BaseInput
        className={clsx(styles.input, className)}
        value={value}
        defaultValue={defaultValue}
        {...rest}
      />
    );
  }

  return (
    <div
      className={clsx(styles.inputWrapper, wrapperClassName)}
      data-has-start-adornment={startAdornment ? '' : undefined}
      data-has-end-adornment={endAdornment || showClear ? '' : undefined}
    >
      {startAdornment && (
        <div className={styles.startAdornment}>{startAdornment}</div>
      )}
      <BaseInput
        ref={inputRef}
        className={clsx(
          styles.input,
          startAdornment && styles.inputWithStartAdornment,
          (endAdornment || showClear) && styles.inputWithEndAdornment,
          className,
        )}
        value={value}
        defaultValue={defaultValue}
        {...rest}
      />
      {showClear && (
        <IconButton
          className={styles.clearButton}
          onClick={handleClear}
          aria-label="Clear"
          tabIndex={-1}
          variant="ghost"
          size="sm"
        >
          <XClose />
        </IconButton>
      )}
      {endAdornment && (
        <div className={styles.endAdornment}>{endAdornment}</div>
      )}
    </div>
  );
}
