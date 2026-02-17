'use client'

import { useRender } from '@base-ui/react/use-render'
import clsx from 'clsx'
import { ChevronDown, X } from 'lucide-react'
import {
  type ComponentProps,
  type MouseEvent,
  type ReactElement,
  type Ref,
  useCallback,
  useMemo,
  useState,
} from 'react'
import { parseColor } from 'react-aria-components'
import { IconButton } from '../../icon-button/icon-button'
import { Popover } from '../../popover/popover'
import { ColorPickerEditor } from './color-picker-editor'
import { ColorPickerHexInput } from './color-picker-hex-input'
import { ColorPickerPresetList } from './color-picker-preset-list'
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
  renderPopover?: ReactElement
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
  renderPopover,
}: ColorPickerProps<TPreset, Value>) {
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

  const [isOpen, setIsOpen] = useState(false)

  const handleOpenChange = useCallback(
    (open: boolean) => {
      setIsOpen(open)
      onOpenChangeProp?.(open)
    },
    [onOpenChangeProp],
  )

  const handleEscape = useCallback(() => {
    handleOpenChange(false)
  }, [handleOpenChange])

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
      className={clsx(styles.trigger, className)}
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

  const popoverContent = (
    <>
      <div className={styles.section}>
        <ColorPickerEditor
          color={effectivePickerColor}
          onChange={handleColorChange}
          disabled={presetsOnly}
        />
      </div>

      <div className={styles.section}>
        <ColorPickerHexInput
          displayHex={displayHex}
          displayColor={effectiveDisplayColor}
          matchedSwatch={matchedPreset?.swatch}
          disabled={presetsOnly}
          onPreview={previewHexInput}
          onCommit={commitHexInput}
        />
      </div>

      <div className={styles.separator} />

      <ColorPickerPresetList
        presets={presets}
        selectedValue={matchedPreset?.value ?? null}
        open={isOpen}
        onSelect={handlePresetSelect}
        onEscape={handleEscape}
      />
    </>
  )

  const popoverProps = {
    open: isOpen,
    onOpenChange: handleOpenChange,
    renderTrigger: triggerControl,
    arrow: false,
    popupClassName: styles.popup,
    'aria-label': 'Color picker',
    children: popoverContent,
  }

  const customPopover = useRender({
    render: renderPopover,
    props: popoverProps,
    enabled: renderPopover != null,
  })

  return (
    <div className={styles.root} data-clearable={showClear || undefined}>
      <span ref={containerRef} style={{ display: 'none' }} />
      {customPopover ?? <Popover {...popoverProps} />}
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
