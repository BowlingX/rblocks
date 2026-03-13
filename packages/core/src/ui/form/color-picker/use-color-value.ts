'use client'

import { formatRgb, parse } from 'culori'
import {
  type RefCallback,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { type Color, parseColor } from 'react-aria-components'
import { TRANSPARENT_HEX } from './preset-colors'

type Format = 'hex' | 'rgb' | 'hsl'

const CSS_VAR_RE = /^var\(/

const DEFAULT_HSB = parseColor('hsb(0, 100%, 100%)')

function tryParseColor(value: string): Color | null {
  if (!value || CSS_VAR_RE.test(value)) return null
  try {
    return parseColor(value === 'transparent' ? TRANSPARENT_HEX : value)
  } catch {
    return null
  }
}

function colorToString(color: Color, format: Format) {
  const hasAlpha = color.getChannelValue('alpha') < 1
  if (format === 'hex')
    return color.toString(hasAlpha ? 'hexa' : 'hex').toLowerCase()
  if (format === 'rgb') return color.toString(hasAlpha ? 'rgba' : 'rgb')
  return color.toString(hasAlpha ? 'hsla' : 'hsl')
}

function normalizeToRgb(value: string): string {
  const parsed = parse(value)
  if (!parsed) return value
  return formatRgb(parsed)
}

function resolveCssVariable(
  el: HTMLElement,
  value: string | null,
): string | null {
  if (!value) return null

  const prev = el.style.color
  el.style.color = value
  const computed = getComputedStyle(el).color
  el.style.color = prev
  if (!computed) return null
  return normalizeToRgb(computed)
}

interface UseColorValueOptions {
  value?: string | null
  defaultValue?: string
  onChange?: (value: string) => void
  format?: Format
}

export function useColorValue({
  value: controlledValue,
  defaultValue = '',
  onChange,
  format = 'hex',
}: UseColorValueOptions) {
  const isControlled = controlledValue !== undefined
  const [internalValue, setInternalValue] = useState(defaultValue)
  const rawValue = isControlled ? controlledValue : internalValue

  const isCssVariable =
    typeof rawValue === 'string' && CSS_VAR_RE.test(rawValue)

  const containerElRef = useRef<HTMLElement | null>(null)
  const containerRef: RefCallback<HTMLElement> = useCallback((el) => {
    containerElRef.current = el
  }, [])

  const [resolvedCssColor, setResolvedCssColor] = useState<string | null>(null)

  useEffect(() => {
    if (!isCssVariable) {
      setResolvedCssColor(null)
      return
    }
    if (!containerElRef.current) return
    setResolvedCssColor(resolveCssVariable(containerElRef.current, rawValue))
  }, [isCssVariable, rawValue])

  const displayColor = isCssVariable ? resolvedCssColor : rawValue || null

  const displayHex = useMemo(() => {
    if (!isCssVariable) return rawValue || ''
    if (!resolvedCssColor) return rawValue || ''
    const parsed = tryParseColor(resolvedCssColor)
    if (parsed) return colorToString(parsed, format)
    return resolvedCssColor
  }, [isCssVariable, resolvedCssColor, rawValue, format])

  const [pickerColor, setPickerColor] = useState<Color>(() => {
    const initial = controlledValue ?? defaultValue
    const parsed = initial ? tryParseColor(initial) : null
    return parsed?.toFormat('hsb') ?? DEFAULT_HSB
  })

  const lastOutputRef = useRef(controlledValue ?? defaultValue ?? '')

  useEffect(() => {
    if (isCssVariable && resolvedCssColor) {
      const parsed = tryParseColor(resolvedCssColor)
      if (parsed) {
        setPickerColor(parsed.toFormat('hsb'))
      }
    }
  }, [isCssVariable, resolvedCssColor])

  useEffect(() => {
    if (
      isControlled &&
      controlledValue !== lastOutputRef.current &&
      typeof controlledValue === 'string' &&
      !CSS_VAR_RE.test(controlledValue)
    ) {
      const parsed = tryParseColor(controlledValue)
      if (parsed) {
        setPickerColor(parsed.toFormat('hsb'))
      }
    }
  }, [controlledValue, isControlled])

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

  const handleColorChange = useCallback(
    (color: Color) => {
      setPickerColor(color)
      const str = colorToString(color, format)
      setValue(str)
    },
    [format, setValue],
  )

  const previewHexInput = useCallback(
    (inputValue: string) => {
      const parsed = tryParseColor(inputValue)
      if (parsed) {
        setPickerColor(parsed.toFormat('hsb'))
        setValue(colorToString(parsed, format))
      } else if (CSS_VAR_RE.test(inputValue)) {
        setValue(inputValue)
      }
    },
    [format, setValue],
  )

  const commitHexInput = useCallback(
    (inputValue: string) => {
      if (CSS_VAR_RE.test(inputValue)) {
        setValue(inputValue)
        return
      }
      const parsed = tryParseColor(inputValue)
      if (parsed) {
        const str = colorToString(parsed, format)
        setValue(str)
        setPickerColor(parsed.toFormat('hsb'))
      }
    },
    [format, setValue],
  )

  const handlePresetSelect = useCallback(
    (presetValue: string) => {
      const color = tryParseColor(presetValue)
      if (color) {
        const str = colorToString(color, format)
        setValue(str)
        setPickerColor(color.toFormat('hsb'))
        return
      }
      if (CSS_VAR_RE.test(presetValue) && containerElRef.current) {
        const resolved = resolveCssVariable(containerElRef.current, presetValue)
        if (resolved) {
          setResolvedCssColor(resolved)
          const parsed = tryParseColor(resolved)
          if (parsed) {
            setPickerColor(parsed.toFormat('hsb'))
          }
        }
      }
      setValue(presetValue)
    },
    [format, setValue],
  )

  const clear = useCallback(() => {
    lastOutputRef.current = ''
    if (!isControlled) {
      setInternalValue('')
    }
    setPickerColor(DEFAULT_HSB)
    setResolvedCssColor(null)
    onChange?.('')
  }, [isControlled, onChange])

  return {
    rawValue,
    pickerColor,
    isCssVariable,
    displayColor,
    displayHex,
    containerRef,
    handleColorChange,
    previewHexInput,
    commitHexInput,
    handlePresetSelect,
    clear,
  }
}
