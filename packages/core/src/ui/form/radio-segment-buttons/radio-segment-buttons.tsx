import type * as React from 'react'
import {
  type ReactNode,
  cloneElement,
  useCallback,
  useRef,
  useState,
} from 'react'

import { Field as BaseUiField } from '@base-ui/react/field'
import { Radio, RadioRootDataAttributes } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { cx } from 'cva'

import { fieldSurface } from '#ui/form/field-surface.js'
import { SegmentIndicator } from '#ui/shared/segment-indicator.jsx'
import { truncate } from '#ui/shared/truncate.js'
import { VisuallyHidden } from '#ui/visually-hidden'

import styles from './styles.module.css'

type Option<Value> = {
  readonly value: Value
  readonly label: ReactNode
  readonly disabled?: boolean
}

const CHECKED_SELECTOR = `[${RadioRootDataAttributes.checked}]`

function SegmentLabel({ label }: { label: ReactNode }) {
  if (typeof label !== 'string') return label
  return (
    <span className={truncate()} title={label}>
      {label}
    </span>
  )
}

type ExtractValue<T> = T extends Option<infer V> ? V : never

interface Props<
  TOption extends Option<string | number>,
  Value = ExtractValue<TOption>,
> extends Omit<
  React.ComponentProps<typeof RadioGroup>,
  'value' | 'defaultValue' | 'onValueChange' | 'children'
> {
  options: readonly TOption[]
  value?: Value | null
  defaultValue?: Value
  renderLabelElement?: React.ReactElement<React.HTMLAttributes<HTMLElement>>
  onValueChange?: (value: Value) => void
}

// oxlint-disable-next-line jsx_a11y/label-has-associated-control, react-doctor/label-has-associated-control
const DEFAULT_LABEL_ELEMENT = <label />

// Per-option labels inside a `Field`; otherwise every radio inherits the field label's name.
export const FIELD_ITEM_LABEL_ELEMENT = (
  <BaseUiField.Item render={<BaseUiField.Label htmlFor={undefined} />} />
)

export function RadioSegmentButtons<
  TOption extends Option<string | number>,
  Value extends ExtractValue<TOption> = ExtractValue<TOption>,
>({
  options,
  value: controlledValue,
  defaultValue,
  onValueChange,
  disabled,
  className,
  renderLabelElement = DEFAULT_LABEL_ELEMENT,
  ...rest
}: Props<TOption, Value>) {
  const containerRef = useRef<HTMLDivElement>(null)

  const [internalValue, setInternalValue] = useState<Value | undefined>(
    defaultValue,
  )

  const isControlled = controlledValue !== undefined
  const currentValue = isControlled ? controlledValue : internalValue

  const handleValueChange = useCallback(
    (newValue: unknown) => {
      const typedValue = newValue as Value

      if (!isControlled) {
        setInternalValue(typedValue)
      }

      onValueChange?.(typedValue)
    },
    [isControlled, onValueChange],
  )

  const renderOptions = useCallback(
    (list: readonly TOption[]) => {
      return list.map((option) => {
        return cloneElement(renderLabelElement, {
          key: String(option.value),
          className: cx(styles['label'], {
            [styles['disabled']!]: option.disabled || disabled || undefined,
          }),
          children: (
            <>
              <VisuallyHidden
                render={
                  <Radio.Root
                    value={String(option.value)}
                    disabled={option.disabled}
                    {...(disabled ? { tabIndex: -1 } : {})}
                  />
                }
              >
                <Radio.Indicator className={styles['radioIndicator']} />
              </VisuallyHidden>
              <span className={styles['labelText']}>
                <SegmentLabel label={option.label} />
              </span>
            </>
          ),
        })
      })
    },
    [renderLabelElement, disabled],
  )

  return (
    <RadioGroup
      ref={containerRef}
      className={cx(fieldSurface({ tone: 'card' }), styles['root'], className)}
      value={
        isControlled
          ? controlledValue == null
            ? ''
            : String(controlledValue)
          : undefined
      }
      defaultValue={
        isControlled || defaultValue === undefined
          ? undefined
          : String(defaultValue)
      }
      onValueChange={handleValueChange}
      disabled={disabled}
      {...rest}
    >
      <SegmentIndicator
        containerRef={containerRef}
        activeSelector={CHECKED_SELECTOR}
        segmentSelector={`.${styles['label']}`}
        activeKey={currentValue}
      />
      {renderOptions(options)}
    </RadioGroup>
  )
}
