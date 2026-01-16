import { Select as BaseSelect } from '@base-ui/react/select';
import { Check } from '@untitledui/icons/Check';
import { ChevronDown } from '@untitledui/icons/ChevronDown';
import { ChevronUp } from '@untitledui/icons/ChevronUp';
import type * as React from 'react';
import { type ComponentProps, type ReactNode, useCallback } from 'react';
import { usePortalContainer } from '@/lib/components/ui/theme';

import styles from './styles.module.css';

type Option<Value> = {
  readonly value: Value;
  readonly label: ReactNode;
};

type OptionGroup<Value> = {
  readonly groupLabel: string;
  readonly options: readonly Option<Value>[];
};

type Options<Value> = Option<Value> | OptionGroup<Value>;

type ExtractValue<T> =
  T extends Option<infer V> ? V : T extends OptionGroup<infer V> ? V : never;

interface Props<
  TOption extends Options<unknown>,
  Multiple extends boolean | undefined = false,
  Value = ExtractValue<TOption>,
> extends Omit<
    React.ComponentProps<typeof BaseSelect.Root<Value, Multiple>>,
    'value' | 'defaultValue'
  > {
  placeholder?: string;
  options: readonly TOption[];
  triggerProps?: ComponentProps<typeof BaseSelect.Trigger>;
  value?: Multiple extends true ? Value[] : Value | null;
  defaultValue?: Multiple extends true ? Value[] : Value;
}

type OptionItemProps<Value> = ComponentProps<typeof BaseSelect.Item> & {
  option: Option<Value>;
};

const EMPTY_STR_VALUE = '';

const OptionItem = <Value,>({ option, ...rest }: OptionItemProps<Value>) => (
  <BaseSelect.Item
    className={styles.item}
    value={option.value || EMPTY_STR_VALUE}
    {...(option.value === null
      ? {
          'data-is-empty-option': true,
        }
      : {})}
    {...rest}
  >
    <BaseSelect.ItemIndicator className={styles.itemIndicator}>
      <Check className={styles.iconSmall} />
    </BaseSelect.ItemIndicator>
    <BaseSelect.ItemText className={styles.itemText}>
      {option.label}
    </BaseSelect.ItemText>
  </BaseSelect.Item>
);

const getSelectedOption = <T,>(
  value: T | undefined | null,
  options: readonly Options<T>[],
): Option<T> | undefined => {
  if (typeof value === 'undefined') {
    return undefined;
  }
  return options.find((option) => {
    if ('groupLabel' in option) {
      return getSelectedOption(value, option.options);
    }
    if (value === option.value) {
      return option;
    }
    return false;
  }) as Option<T> | undefined;
};

const getSelectedOptions = <T,>(
  value: T[] | undefined | null,
  options: readonly Options<T>[],
): Option<T>[] | undefined => {
  if (typeof value === 'undefined') {
    return undefined;
  }
  return options.filter((option) => {
    if ('groupLabel' in option) {
      return getSelectedOptions(value, option.options);
    }
    if (value?.includes(option.value)) {
      return option;
    }
    return false;
  }) as Option<T>[] | undefined;
};

const emptyMultipleValue = [] as const;

export default function Select<
  TOption extends Options<unknown>,
  Multiple extends boolean | undefined = false,
  Value extends ExtractValue<TOption> = ExtractValue<TOption>,
>({
  options,
  placeholder,
  value,
  defaultValue,
  triggerProps,
  multiple,
  ...rest
}: Props<TOption, Multiple, Value>) {
  const portalContainer = usePortalContainer();
  const valueRenderer = useCallback(
    (val: Value) => {
      if (multiple) {
        if ((val as Value[])?.length === 0) {
          return <span className={styles.placeholder}>{placeholder}</span>;
        }
        const selectedOptions = getSelectedOptions(
          (val || defaultValue) as Value[],
          options as readonly Options<Value>[],
        );
        return selectedOptions?.map((option) => option.label).join(', ');
      }

      const label = getSelectedOption(
        (val || defaultValue || null) as Value,
        options as readonly Options<Value>[],
      )?.label;
      return val === EMPTY_STR_VALUE ? (
        <span className={styles.placeholder}>{label || placeholder}</span>
      ) : (
        label
      );
    },
    [multiple, defaultValue, options, placeholder],
  );

  return (
    <BaseSelect.Root<Value, Multiple>
      value={
        value === null
          ? ((multiple ? emptyMultipleValue : EMPTY_STR_VALUE) as Value &
              Value[])
          : (value as Value & Value[])
      }
      defaultValue={
        (defaultValue ??
          (multiple ? emptyMultipleValue : EMPTY_STR_VALUE)) as Value & Value[]
      }
      multiple={multiple}
      {...rest}
    >
      <BaseSelect.Trigger className={styles.trigger} {...triggerProps}>
        <BaseSelect.Value>{valueRenderer}</BaseSelect.Value>
        <BaseSelect.Icon className={styles.triggerIcon}>
          <ChevronDown className={styles.icon} />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal container={portalContainer}>
        <BaseSelect.Positioner
          alignItemWithTrigger={false}
          className={styles.positioner}
          sideOffset={8}
        >
          <BaseSelect.Popup className={styles.popup}>
            <BaseSelect.ScrollUpArrow
              className={`${styles.scrollArrow} ${styles.scrollUpArrow}`}
            >
              <ChevronUp className={styles.iconSmall} />
            </BaseSelect.ScrollUpArrow>
            <BaseSelect.List className={styles.list}>
              {(options as readonly Options<Value>[]).map((option) => {
                if ('groupLabel' in option) {
                  return (
                    <BaseSelect.Group key={option.groupLabel}>
                      <BaseSelect.GroupLabel className={styles.groupLabel}>
                        {option.groupLabel}
                      </BaseSelect.GroupLabel>
                      {option.options.map((opt) => (
                        <OptionItem option={opt} key={String(opt.value)} />
                      ))}
                    </BaseSelect.Group>
                  );
                }
                return (
                  <OptionItem option={option} key={String(option.value)} />
                );
              })}
            </BaseSelect.List>
            <BaseSelect.ScrollDownArrow
              className={`${styles.scrollArrow} ${styles.scrollDownArrow}`}
            >
              <ChevronDown className={styles.iconSmall} />
            </BaseSelect.ScrollDownArrow>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
