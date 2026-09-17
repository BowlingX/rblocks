'use client'

import {
  type ComponentProps,
  type MouseEvent,
  type Ref,
  useCallback,
  useMemo,
} from 'react'

import { Combobox } from '@base-ui/react/combobox'
import { cx } from 'cva'
import { ChevronDown, X } from 'lucide-react'
import { parseColor } from 'react-aria-components/ColorPicker'
import { useIntl } from 'react-intl'

import { OptionItem } from '#ui/form/combobox'
import { fieldSurface, fieldText } from '#ui/form/field-surface.js'
import { fieldIcon } from '#ui/form/field-trigger.js'
import { Input } from '#ui/form/input'
import { popupPositioner, popupSurface } from '#ui/form/popup-surface.js'
import { IconButton } from '#ui/icon-button'
import { usePortalContainer } from '#ui/theme'

import { ColorPickerEditor } from './color-picker-editor.js'
import { ColorPickerHexInput } from './color-picker-hex-input.js'
import { messages } from './color-picker.lang.js'
import { ColorSwatch } from './color-swatch.js'
import {
  type ColorPreset,
  type ExtractPresetValue,
  TRANSPARENT_HEX,
  defaultPresets,
} from './preset-colors.js'
import styles from './styles.module.css'
import { useColorValue } from './use-color-value.js'

type Format = 'hex' | 'rgb' | 'hsl'

const getPresetValue = (preset: ColorPreset) => preset.value
const getPresetLabel = (preset: ColorPreset) => preset.label

const stopPointerDown: NonNullable<
  ComponentProps<typeof IconButton>['onPointerDown']
> = (e) => e.stopPropagation()

const normalizeColor = (value: string) =>
  value.toLowerCase() === 'transparent' ? TRANSPARENT_HEX : value.toLowerCase()

function useMatchedPreset<TPreset extends ColorPreset>(
  rawValue: string,
  presets: readonly TPreset[],
) {
  const matchedPreset = useMemo(() => {
    if (!rawValue) return null
    const normalizedRaw = normalizeColor(rawValue)
    return (
      presets.find(
        (preset) => normalizeColor(preset.value) === normalizedRaw,
      ) ?? null
    )
  }, [rawValue, presets])

  const swatchPickerColor = useMemo(() => {
    const swatch = matchedPreset?.swatch
    return swatch ? parseColor(swatch).toFormat('hsb') : null
  }, [matchedPreset?.swatch])

  return {
    matchedPreset,
    selectedValue: matchedPreset?.value ?? null,
    swatchPickerColor,
  }
}

function usePresetItems(presets: readonly ColorPreset[]) {
  return useMemo(
    () =>
      Combobox.createItems<ColorPreset, string>(presets, {
        getValue: getPresetValue,
        getLabel: getPresetLabel,
      }),
    [presets],
  )
}

function ColorPickerPresets<TPreset extends ColorPreset>({
  withSeparator,
}: {
  withSeparator: boolean
}) {
  const intl = useIntl()
  return (
    <>
      {withSeparator && <div className={styles['separator']} />}
      <div className={styles['presetSection']}>
        <Combobox.Input
          render={<Input />}
          placeholder={intl.formatMessage(messages.searchColors)}
        />
        <Combobox.List className={styles['presetList']}>
          {(preset: TPreset) => (
            <OptionItem
              key={preset.value}
              item={preset}
              indicatorPosition="end"
              startContent={
                <ColorSwatch color={preset.swatch ?? preset.value} />
              }
            />
          )}
        </Combobox.List>
      </div>
    </>
  )
}

export interface ColorPickerProps<
  TPreset extends ColorPreset = ColorPreset,
  Value extends ExtractPresetValue<TPreset> = ExtractPresetValue<TPreset>,
> extends Pick<
  ComponentProps<'button'>,
  'id' | 'onBlur' | 'onFocus' | 'aria-labelledby' | 'aria-describedby'
> {
  ref?: Ref<HTMLButtonElement>
  value?: Value
  defaultValue?: Value
  onChange?: (value: Value) => void
  onClear?: () => void
  onOpenChange?: (open: boolean) => void
  /** @default 'Pick a color' */
  placeholder?: string
  disabled?: boolean
  readOnly?: boolean
  /** Show a clear button when a value is selected */
  clearable?: boolean
  presets?: readonly TPreset[]
  /** @default 'hex' */
  format?: Format
  /** Only show the preset list, hiding the color area, sliders, and hex input */
  presetsOnly?: boolean
  className?: string
}

export function ColorPicker<
  TPreset extends ColorPreset = ColorPreset,
  Value extends ExtractPresetValue<TPreset> = ExtractPresetValue<TPreset>,
>({
  ref,
  value,
  defaultValue,
  onChange,
  onClear,
  onOpenChange,
  placeholder,
  disabled = false,
  readOnly = false,
  clearable = false,
  presets = defaultPresets as readonly TPreset[],
  format = 'hex',
  presetsOnly = false,
  id,
  onBlur,
  onFocus,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  className,
}: ColorPickerProps<TPreset, Value>) {
  const intl = useIntl()
  const portalContainer = usePortalContainer()
  const resolvedPlaceholder =
    placeholder ?? intl.formatMessage(messages.pickColor)

  const {
    rawValue,
    pickerColor,
    displayColor,
    displayHex,
    containerRef,
    handleColorChange,
    previewHexInput,
    commitHexInput,
    handlePresetSelect,
    clear,
  } = useColorValue({
    value: value as string | undefined,
    defaultValue: defaultValue as string | undefined,
    onChange: onChange as ((value: string) => void) | undefined,
    format,
  })

  const handleClear = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      e.preventDefault()
      clear()
      onClear?.()
    },
    [clear, onClear],
  )

  const showClear = clearable && !!rawValue && !disabled && !readOnly

  const { matchedPreset, selectedValue, swatchPickerColor } = useMatchedPreset(
    rawValue,
    presets,
  )

  const effectivePickerColor = swatchPickerColor ?? pickerColor
  const effectiveDisplayColor = matchedPreset?.swatch ?? displayColor
  const displayLabel = matchedPreset?.label ?? (rawValue || null)

  const items = usePresetItems(presets)

  const handlePresetChange = useCallback(
    (presetValue: string | null) => {
      if (presetValue) {
        handlePresetSelect(presetValue)
      }
    },
    [handlePresetSelect],
  )

  return (
    <Combobox.Root<string, false, ColorPreset>
      value={selectedValue}
      onValueChange={handlePresetChange}
      onOpenChange={onOpenChange}
      disabled={disabled}
      readOnly={readOnly}
      items={items}
    >
      <div className={styles['root']} data-clearable={showClear || undefined}>
        <span ref={containerRef} className={styles['portalAnchor']} />
        <div className={styles['triggerWrapper']}>
          <Combobox.Trigger
            ref={ref}
            id={id}
            className={cx(
              fieldSurface(),
              fieldText(),
              styles['trigger'],
              className,
            )}
            onBlur={onBlur}
            onFocus={onFocus}
            aria-labelledby={ariaLabelledBy}
            aria-describedby={ariaDescribedBy}
            data-readonly={readOnly || undefined}
          >
            <Combobox.Value
              placeholder={
                <span className={styles['placeholder']}>
                  {resolvedPlaceholder}
                </span>
              }
            >
              <ColorSwatch color={effectiveDisplayColor} />
              <span className={styles['triggerLabel']}>
                {displayLabel || resolvedPlaceholder}
              </span>
            </Combobox.Value>
          </Combobox.Trigger>
          {showClear && (
            <IconButton
              className={styles['clearButton']}
              aria-label={intl.formatMessage(messages.clearColor)}
              tabIndex={-1}
              variant="muted"
              size="sm"
              onClick={handleClear}
              onPointerDown={stopPointerDown}
            >
              <X />
            </IconButton>
          )}
          <Combobox.Icon className={styles['triggerIcon']}>
            <ChevronDown className={fieldIcon()} />
          </Combobox.Icon>
        </div>
        <Combobox.Portal container={portalContainer}>
          <Combobox.Positioner
            className={popupPositioner()}
            sideOffset={8}
            align="center"
          >
            <Combobox.Popup
              className={popupSurface({ class: styles['popup'] })}
              aria-label={intl.formatMessage(messages.colorPicker)}
            >
              {!presetsOnly && (
                <>
                  <div className={styles['section']}>
                    <ColorPickerEditor
                      color={effectivePickerColor}
                      onChange={handleColorChange}
                    />
                  </div>

                  <div className={styles['section']}>
                    <ColorPickerHexInput
                      displayHex={displayHex}
                      displayColor={effectiveDisplayColor}
                      matchedSwatch={matchedPreset?.swatch}
                      onPreview={previewHexInput}
                      onCommit={commitHexInput}
                    />
                  </div>
                </>
              )}

              {presets.length > 0 && (
                <ColorPickerPresets<TPreset> withSeparator={!presetsOnly} />
              )}
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </div>
    </Combobox.Root>
  )
}
