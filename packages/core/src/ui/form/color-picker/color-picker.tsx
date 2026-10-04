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
import { type Color, parseColor } from 'react-aria-components/ColorPicker'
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
import { type UseColorValueOptions, useColorValue } from './use-color-value.js'

type Format = 'hex' | 'rgb' | 'hsl'

const getPresetValue = (preset: ColorPreset) => preset.value
const getPresetLabel = (preset: ColorPreset) => preset.label

const stopPointerDown: NonNullable<
  ComponentProps<typeof IconButton>['onPointerDown']
> = (e) => e.stopPropagation()

const normalizeColor = (value: string) =>
  value.toLowerCase() === 'transparent' ? TRANSPARENT_HEX : value.toLowerCase()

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

function useColorPickerState<TPreset extends ColorPreset>(
  options: UseColorValueOptions,
  presets: readonly TPreset[],
) {
  const color = useColorValue(options)
  const { rawValue, handlePresetSelect } = color
  const matchedPreset = useMemo(() => {
    if (!rawValue) return null
    const normalizedRaw = normalizeColor(rawValue)
    return (
      presets.find(
        (preset) => normalizeColor(preset.value) === normalizedRaw,
      ) ?? null
    )
  }, [rawValue, presets])

  const swatch = matchedPreset?.swatch
  const swatchPickerColor = useMemo(
    () => (swatch ? parseColor(swatch).toFormat('hsb') : null),
    [swatch],
  )

  const handlePresetChange = useCallback(
    (presetValue: string | null) => {
      if (presetValue) handlePresetSelect(presetValue)
    },
    [handlePresetSelect],
  )

  return {
    ...color,
    handlePresetChange,
    items: usePresetItems(presets),
    swatch,
    selectedValue: matchedPreset?.value ?? null,
    pickerColor: swatchPickerColor ?? color.pickerColor,
    displayColor: swatch ?? color.displayColor,
    displayLabel: matchedPreset?.label ?? (rawValue || null),
  }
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

function ClearColorButton({ onClear }: { onClear: () => void }) {
  const intl = useIntl()
  const handleClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      e.preventDefault()
      onClear()
    },
    [onClear],
  )
  return (
    <IconButton
      className={styles['clearButton']}
      aria-label={intl.formatMessage(messages.clearColor)}
      tabIndex={-1}
      variant="muted"
      size="sm"
      onClick={handleClick}
      onPointerDown={stopPointerDown}
    >
      <X />
    </IconButton>
  )
}

interface ColorEditingState {
  pickerColor: Color
  displayHex: string
  displayColor: string | null
  swatch: string | undefined
  handleColorChange: (color: Color) => void
  previewHexInput: (hex: string) => void
  commitHexInput: (hex: string) => void
}

interface ColorPickerPopupProps {
  color: ColorEditingState
  presetsOnly: boolean
  showPresets: boolean
}

function ColorPickerPopup<TPreset extends ColorPreset>({
  color,
  presetsOnly,
  showPresets,
}: ColorPickerPopupProps) {
  const intl = useIntl()
  const portalContainer = usePortalContainer()
  return (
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
          {presetsOnly ? null : (
            <>
              <div className={styles['section']}>
                <ColorPickerEditor
                  color={color.pickerColor}
                  onChange={color.handleColorChange}
                />
              </div>
              <div className={styles['section']}>
                <ColorPickerHexInput
                  displayHex={color.displayHex}
                  displayColor={color.displayColor}
                  matchedSwatch={color.swatch}
                  onPreview={color.previewHexInput}
                  onCommit={color.commitHexInput}
                />
              </div>
            </>
          )}
          {showPresets ? (
            <ColorPickerPresets<TPreset> withSeparator={!presetsOnly} />
          ) : null}
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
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

type ColorPickerTriggerProps = Pick<
  ColorPickerProps,
  | 'ref'
  | 'id'
  | 'onBlur'
  | 'onFocus'
  | 'aria-labelledby'
  | 'aria-describedby'
  | 'placeholder'
  | 'readOnly'
  | 'className'
> & {
  displayColor: string | null
  displayLabel: string | null
  onClear: (() => void) | undefined
}

function ColorPickerTrigger({
  ref,
  placeholder,
  readOnly,
  className,
  displayColor,
  displayLabel,
  onClear,
  ...triggerProps
}: ColorPickerTriggerProps) {
  const intl = useIntl()
  const resolvedPlaceholder =
    placeholder ?? intl.formatMessage(messages.pickColor)
  return (
    <div className={styles['triggerWrapper']}>
      <Combobox.Trigger
        ref={ref}
        {...triggerProps}
        className={cx(
          fieldSurface(),
          fieldText(),
          styles['trigger'],
          className,
        )}
        data-readonly={readOnly || undefined}
      >
        <Combobox.Value
          placeholder={
            <span className={styles['placeholder']}>{resolvedPlaceholder}</span>
          }
        >
          <ColorSwatch color={displayColor} />
          <span className={styles['triggerLabel']}>
            {displayLabel || resolvedPlaceholder}
          </span>
        </Combobox.Value>
      </Combobox.Trigger>
      {onClear ? <ClearColorButton onClear={onClear} /> : null}
      <Combobox.Icon className={styles['triggerIcon']}>
        <ChevronDown className={fieldIcon()} />
      </Combobox.Icon>
    </div>
  )
}

export function ColorPicker<
  TPreset extends ColorPreset = ColorPreset,
  Value extends ExtractPresetValue<TPreset> = ExtractPresetValue<TPreset>,
>({
  value,
  defaultValue,
  onChange,
  onClear,
  onOpenChange,
  disabled = false,
  readOnly = false,
  clearable = false,
  presets = defaultPresets as readonly TPreset[],
  format = 'hex',
  presetsOnly = false,
  ...triggerProps
}: ColorPickerProps<TPreset, Value>) {
  const { containerRef, ...color } = useColorPickerState(
    { value, defaultValue, onChange, format } as UseColorValueOptions,
    presets,
  )
  const { rawValue, clear } = color

  const handleClear = useCallback(() => {
    clear()
    onClear?.()
  }, [clear, onClear])

  const showClear = clearable && !!rawValue && !disabled && !readOnly

  return (
    <Combobox.Root<string, false, ColorPreset>
      value={color.selectedValue}
      onValueChange={color.handlePresetChange}
      onOpenChange={onOpenChange}
      disabled={disabled}
      readOnly={readOnly}
      items={color.items}
    >
      <div className={styles['root']} data-clearable={showClear || undefined}>
        <span ref={containerRef} className={styles['portalAnchor']} />
        <ColorPickerTrigger
          {...triggerProps}
          readOnly={readOnly}
          displayColor={color.displayColor}
          displayLabel={color.displayLabel}
          onClear={showClear ? handleClear : undefined}
        />
        <ColorPickerPopup<TPreset>
          color={color}
          presetsOnly={presetsOnly}
          showPresets={presets.length > 0}
        />
      </div>
    </Combobox.Root>
  )
}
