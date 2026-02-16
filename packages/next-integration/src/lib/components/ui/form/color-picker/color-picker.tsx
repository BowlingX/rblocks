'use client'

import { Autocomplete } from '@base-ui/react/autocomplete'
import clsx from 'clsx'
import { ChevronDown, X } from 'lucide-react'
import {
  type ChangeEvent,
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ColorArea,
  ColorSlider,
  ColorThumb,
  parseColor,
  SliderTrack,
} from 'react-aria-components'
import { IconButton } from '../../icon-button/icon-button'
import { Popover } from '../../popover/popover'
import { Input } from '../input/input'
import { ColorSwatch } from './color-swatch'
import {
  type ColorPreset,
  defaultPresets,
  type ExtractPresetValue,
  TRANSPARENT_HEX,
} from './preset-colors'
import styles from './styles.module.css'
import { useColorValue } from './use-color-value'

type Format = 'hex' | 'rgb' | 'hsl'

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
  onOpenChange: onOpenChangeProp,
  placeholder = 'Pick a color',
  disabled = false,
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
  const {
    rawValue,
    pickerColor,
    displayColor,
    displayHex,
    resolveRef,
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

  const [isOpen, setIsOpen] = useState(false)
  const [inputText, setInputText] = useState(displayHex)
  const [isInputFocused, setIsInputFocused] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  const handleOpenChange = useCallback(
    (open: boolean) => {
      setIsOpen(open)
      onOpenChangeProp?.(open)
    },
    [onOpenChangeProp],
  )

  useEffect(() => {
    if (!isInputFocused) {
      setInputText(displayHex)
    }
  }, [displayHex, isInputFocused])

  useEffect(() => {
    if (!isOpen) return
    const frame = requestAnimationFrame(() => {
      const selected = listRef.current?.querySelector('[data-selected]')
      // @ts-expect-error `container` is not typed yet, see https://developer.mozilla.org/en-US/docs/Web/API/Element/scrollIntoView#container
      selected?.scrollIntoView({ block: 'nearest', container: 'nearest' })
    })
    return () => cancelAnimationFrame(frame)
  }, [isOpen])

  const handleHexInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value
      setInputText(val)
      previewHexInput(val)
    },
    [previewHexInput],
  )

  const handleHexInputBlur = useCallback(() => {
    setIsInputFocused(false)
    commitHexInput(inputText)
  }, [commitHexInput, inputText])

  const handleHexInputFocus = useCallback(() => {
    setIsInputFocused(true)
  }, [])

  const handleHexInputKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        commitHexInput(inputText)
        e.currentTarget.blur()
      }
    },
    [commitHexInput, inputText],
  )

  const handleSearchKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        handleOpenChange(false)
      }
    },
    [handleOpenChange],
  )

  const handleItemClick = useCallback(
    (preset: ColorPreset) => {
      handlePresetSelect(preset.value)
    },
    [handlePresetSelect],
  )

  const handleClear = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation()
      e.preventDefault()
      clear()
      onClear?.()
    },
    [clear, onClear],
  )

  const showClear = clearable && !!rawValue && !disabled

  const matchedPreset = useMemo(() => {
    if (!rawValue) return null
    const normalize = (v: string) =>
      v.toLowerCase() === 'transparent' ? TRANSPARENT_HEX : v.toLowerCase()
    const normalizedRaw = normalize(rawValue)
    return presets.find((p) => normalize(p.value) === normalizedRaw) ?? null
  }, [rawValue, presets])

  const swatchPickerColor = useMemo(() => {
    const swatch = matchedPreset?.swatch
    if (!swatch) return null
    return parseColor(swatch).toFormat('hsb')
  }, [matchedPreset?.swatch])

  const effectivePickerColor = swatchPickerColor ?? pickerColor
  const effectiveDisplayColor = matchedPreset?.swatch ?? displayColor

  const displayLabel = matchedPreset?.label ?? (rawValue || null)

  const triggerControl = (
    <button
      ref={ref}
      id={id}
      type="button"
      className={styles.triggerButton}
      disabled={disabled}
      onBlur={onBlur}
      onFocus={onFocus}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
    >
      <ColorSwatch color={effectiveDisplayColor} />
      <span
        className={clsx(styles.triggerLabel, !rawValue && styles.placeholder)}
      >
        {displayLabel || placeholder}
      </span>
      <span className={styles.triggerIcon}>
        <ChevronDown className={styles.icon} />
      </span>
    </button>
  )

  return (
    <div
      className={clsx(styles.trigger, className)}
      data-disabled={disabled || undefined}
    >
      {/* This is just to resolve our color values */}
      <span ref={resolveRef} style={{ display: 'none' }} />
      <Popover
        open={isOpen}
        onOpenChange={handleOpenChange}
        renderTrigger={triggerControl}
        arrow={false}
        popupClassName={styles.popup}
        aria-label="Color picker"
      >
        <div className={styles.section}>
          <ColorArea
            isDisabled={presetsOnly}
            className={styles.colorArea}
            value={effectivePickerColor}
            onChange={handleColorChange}
            xChannel="saturation"
            yChannel="brightness"
          >
            <ColorThumb className={styles.colorThumb} />
          </ColorArea>
          <ColorSlider
            isDisabled={presetsOnly}
            className={styles.hueSlider}
            channel="hue"
            value={effectivePickerColor}
            onChange={handleColorChange}
          >
            <SliderTrack className={styles.hueSliderTrack}>
              <ColorThumb className={styles.hueSliderThumb} />
            </SliderTrack>
          </ColorSlider>
          <ColorSlider
            isDisabled={presetsOnly}
            className={styles.alphaSlider}
            channel="alpha"
            value={effectivePickerColor}
            onChange={handleColorChange}
          >
            <SliderTrack className={styles.alphaSliderTrack}>
              <ColorThumb className={styles.hueSliderThumb} />
            </SliderTrack>
          </ColorSlider>
        </div>

        <div className={styles.section}>
          <Input
            disabled={presetsOnly}
            wrapperClassName={styles.hexInputWrapper}
            className={styles.hexInput}
            value={
              isInputFocused ? inputText : (matchedPreset?.swatch ?? displayHex)
            }
            onChange={handleHexInputChange}
            onFocus={handleHexInputFocus}
            onBlur={handleHexInputBlur}
            onKeyDown={handleHexInputKeyDown}
            startAdornment={<ColorSwatch color={effectiveDisplayColor} />}
            placeholder="#000000"
          />
        </div>

        <div className={styles.separator} />

        <Autocomplete.Root
          open
          items={presets as unknown as ColorPreset[]}
          autoHighlight="always"
          keepHighlight
        >
          <Autocomplete.Input
            className={styles.searchInput}
            placeholder="Search colors"
            onKeyDown={handleSearchKeyDown}
          />
          <Autocomplete.Empty className={styles.emptyMessage}>
            No colors found
          </Autocomplete.Empty>
          <Autocomplete.List ref={listRef} className={styles.presetList}>
            {(preset: ColorPreset) => (
              <Autocomplete.Item
                key={preset.value}
                value={preset}
                className={styles.presetItem}
                onClick={() => handleItemClick(preset)}
                data-selected={
                  rawValue.toLowerCase() === preset.value.toLowerCase()
                    ? ''
                    : undefined
                }
              >
                <ColorSwatch color={preset.swatch ?? preset.value} />
                <span className={styles.presetItemLabel}>{preset.label}</span>
                <span className={styles.presetItemValue}>{preset.value}</span>
              </Autocomplete.Item>
            )}
          </Autocomplete.List>
        </Autocomplete.Root>
      </Popover>
      {showClear && (
        <IconButton
          className={styles.clearButton}
          onClick={handleClear}
          aria-label="Clear color"
          tabIndex={-1}
          variant="ghost"
          size="sm"
        >
          <X />
        </IconButton>
      )}
    </div>
  )
}
