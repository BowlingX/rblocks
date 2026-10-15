'use client'

import {
  type Dispatch,
  type RefCallback,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { formatRgb, parse } from 'culori'
import { type Color, parseColor } from 'react-aria-components/ColorPicker'

import { TRANSPARENT_HEX } from './preset-colors.js'

type Format = 'hex' | 'rgb' | 'hsl'

type ColorSink = (value: string | null | undefined) => void

const CSS_VAR_RE = /^var\(/u

const DEFAULT_HSB = parseColor('hsb(0, 100%, 100%)')

function tryParseColor(value: string | null | undefined) {
  if (!value || CSS_VAR_RE.test(value)) return null
  try {
    return parseColor(value === 'transparent' ? TRANSPARENT_HEX : value)
  } catch {
    return null
  }
}

export function toHsb(value: string | null | undefined) {
  return tryParseColor(value)?.toFormat('hsb')
}

function colorToString(color: Color, format: Format) {
  const hasAlpha = color.getChannelValue('alpha') < 1
  if (format === 'hex')
    return color.toString(hasAlpha ? 'hexa' : 'hex').toLowerCase()
  if (format === 'rgb') return color.toString(hasAlpha ? 'rgba' : 'rgb')
  return color.toString(hasAlpha ? 'hsla' : 'hsl')
}

function formatResolvedColor(resolved: string, format: Format) {
  const parsed = tryParseColor(resolved)
  return parsed ? colorToString(parsed, format) : resolved
}

function normalizeToRgb(value: string) {
  const parsed = parse(value)
  if (!parsed) return value
  return formatRgb(parsed)
}

function resolveCssVariable(el: HTMLElement, value: string) {
  const prev = el.style.color
  el.style.color = value
  const computed = getComputedStyle(el).color
  el.style.color = prev
  if (!computed) return null
  return normalizeToRgb(computed)
}

export interface UseColorValueOptions {
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  format?: Format
}

function usePickerColor(initialValue: string | undefined) {
  const [pickerColor, setPickerColor] = useState<Color>(
    () => toHsb(initialValue) ?? DEFAULT_HSB,
  )
  const syncPickerColor = useCallback<ColorSink>((value) => {
    const hsb = toHsb(value)
    if (hsb) setPickerColor(hsb)
  }, [])
  return { pickerColor, setPickerColor, syncPickerColor }
}

function useColorOutput(
  { value: controlledValue, defaultValue = '', onChange }: UseColorValueOptions,
  onExternalChange: ColorSink,
) {
  const isControlled = controlledValue !== undefined
  const [internalValue, setInternalValue] = useState(defaultValue)
  const lastOutputRef = useRef(controlledValue ?? defaultValue ?? '')

  useEffect(() => {
    if (isControlled && controlledValue !== lastOutputRef.current) {
      onExternalChange(controlledValue)
    }
  }, [controlledValue, isControlled, onExternalChange])

  const setValue = useCallback(
    (newValue: string) => {
      lastOutputRef.current = newValue
      if (!isControlled) {
        setInternalValue(newValue)
      }
      onChange?.(newValue)
    },
    [isControlled, onChange],
  )

  return {
    rawValue: isControlled ? controlledValue : internalValue,
    isControlled,
    setValue,
  }
}

function useColorDisplay(rawValue: string, format: Format) {
  const isCssVariable = CSS_VAR_RE.test(rawValue)

  const containerElRef = useRef<HTMLElement | null>(null)
  const containerRef: RefCallback<HTMLElement> = useCallback((el) => {
    containerElRef.current = el
  }, [])

  const [resolvedCss, setResolvedCss] = useState<{
    value: string
    color: string | null
  } | null>(null)
  const resolvedCssColor =
    isCssVariable && resolvedCss?.value === rawValue ? resolvedCss.color : null

  useEffect(() => {
    if (!isCssVariable || !containerElRef.current) return
    const color = resolveCssVariable(containerElRef.current, rawValue)
    setResolvedCss((previous) =>
      previous?.value === rawValue && previous.color === color
        ? previous
        : { value: rawValue, color },
    )
  }, [isCssVariable, rawValue])

  const resolveCssColor = useCallback((value: string) => {
    const el = containerElRef.current
    const color = el && resolveCssVariable(el, value)
    if (color) setResolvedCss({ value, color })
    return color
  }, [])

  const displayHex = useMemo(
    () =>
      resolvedCssColor
        ? formatResolvedColor(resolvedCssColor, format)
        : rawValue || '',
    [resolvedCssColor, rawValue, format],
  )

  return {
    isCssVariable,
    displayColor: isCssVariable ? resolvedCssColor : rawValue || null,
    displayHex,
    containerRef,
    resolvedCssColor,
    resolveCssColor,
  }
}

function useColorEditing(
  format: Format,
  setValue: (value: string) => void,
  setPickerColor: Dispatch<SetStateAction<Color>>,
) {
  const applyParsedColor = useCallback(
    (parsed: Color) => {
      setPickerColor(parsed.toFormat('hsb'))
      setValue(colorToString(parsed, format))
    },
    [format, setPickerColor, setValue],
  )

  const applyColorInput = useCallback(
    (inputValue: string) => {
      const parsed = tryParseColor(inputValue)
      if (parsed) applyParsedColor(parsed)
      else if (CSS_VAR_RE.test(inputValue)) setValue(inputValue)
    },
    [applyParsedColor, setValue],
  )

  return { applyParsedColor, applyColorInput }
}

export function useColorValue({
  format = 'hex',
  ...options
}: UseColorValueOptions) {
  const { pickerColor, setPickerColor, syncPickerColor } = usePickerColor(
    options.value ?? options.defaultValue,
  )
  const { rawValue, isControlled, setValue } = useColorOutput(
    options,
    syncPickerColor,
  )
  const { resolvedCssColor, resolveCssColor, ...display } = useColorDisplay(
    rawValue,
    format,
  )
  useEffect(() => {
    syncPickerColor(resolvedCssColor)
  }, [resolvedCssColor, syncPickerColor])
  const { applyParsedColor, applyColorInput } = useColorEditing(
    format,
    setValue,
    setPickerColor,
  )

  const handlePresetSelect = useCallback(
    (presetValue: string) => {
      const color = tryParseColor(presetValue)
      if (color) {
        applyParsedColor(color)
        return
      }
      if (CSS_VAR_RE.test(presetValue)) {
        syncPickerColor(resolveCssColor(presetValue))
      }
      setValue(presetValue)
    },
    [applyParsedColor, resolveCssColor, syncPickerColor, setValue],
  )

  const clear = useCallback(() => {
    setValue('')
    if (!isControlled) setPickerColor(DEFAULT_HSB)
  }, [isControlled, setPickerColor, setValue])

  return {
    ...display,
    rawValue,
    pickerColor,
    handleColorChange: applyParsedColor,
    applyHexInput: applyColorInput,
    handlePresetSelect,
    clear,
  }
}
