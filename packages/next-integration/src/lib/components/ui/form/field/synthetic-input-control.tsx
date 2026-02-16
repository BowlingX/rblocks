'use client';

import { Field as BaseField } from '@base-ui/react/field';
import { useRender } from '@base-ui/react/use-render';
import {
  type ComponentProps,
  type HTMLProps,
  type ReactElement,
  useCallback,
  useRef,
} from 'react';
import { mergeRefs } from '@/lib/utils/merge-refs';
import { setNativeInputValue } from '../set-native-input-value';
import styles from './styles.module.css';

export interface SyntheticInputControlRenderProps
  extends Pick<ComponentProps<'input'>, 'id' | 'disabled'> {
  value: string | undefined;
  defaultValue: string;
  onChange: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
}

export interface SyntheticInputControlProps
  extends Omit<BaseField.Control.Props, 'render' | 'onChange' | 'children'> {
  render:
    | ReactElement
    | ((props: SyntheticInputControlRenderProps) => ReactElement);
  className?: string;
}

interface ControlRenderProps extends HTMLProps<HTMLInputElement> {
  value?: string;
  defaultValue?: string;
  disabled?: boolean;
}

function SyntheticInputControlInner({
  renderProps,
  render,
}: {
  renderProps: ControlRenderProps;
  render: SyntheticInputControlProps['render'];
}) {
  const inputRef = useRef<HTMLInputElement>(null);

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
  } = renderProps;
  const normalizedDefaultValue =
    typeof defaultValue === 'string' ? defaultValue : '';

  const onChange = useCallback((newValue: string) => {
    if (inputRef.current) {
      setNativeInputValue(inputRef.current, newValue);
    }
  }, []);

  const onFocus = useCallback(() => {
    inputRef.current?.dispatchEvent(
      new FocusEvent('focusin', { bubbles: true }),
    );
  }, []);

  const onBlur = useCallback(() => {
    inputRef.current?.dispatchEvent(
      new FocusEvent('focusout', { bubbles: true }),
    );
  }, []);

  const renderElement = useRender({
    render: render as useRender.RenderProp,
    props: {
      ...inputProps,
      id,
      value: value as string | undefined,
      defaultValue: normalizedDefaultValue,
      disabled,
      onChange,
      onFocus,
      onBlur,
    },
    defaultTagName: 'div',
  });

  return (
    <>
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
        className={styles.hiddenInput}
      />
      {renderElement}
    </>
  );
}

export function SyntheticInputControl({
  render,
  ...controlProps
}: SyntheticInputControlProps) {
  return (
    <BaseField.Control
      {...controlProps}
      render={(renderProps) => (
        <SyntheticInputControlInner
          renderProps={renderProps as ControlRenderProps}
          render={render}
        />
      )}
    />
  );
}
