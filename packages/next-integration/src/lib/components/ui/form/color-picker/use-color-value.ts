'use client';

import {
  type RefCallback,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type Color, parseColor } from 'react-aria-components';

type Format = 'hex' | 'rgb' | 'hsl';

const CSS_VAR_RE = /^var\(/;

const DEFAULT_HSB = parseColor('hsb(0, 100%, 100%)');

function tryParseColor(value: string): Color | null {
  if (!value || CSS_VAR_RE.test(value)) return null;
  try {
    return parseColor(value === 'transparent' ? '#00000000' : value);
  } catch {
    return null;
  }
}

function normalizeComputedColor(computed: string): string | null {
  if (!computed) return null;
  if (computed.startsWith('rgb')) return computed;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = computed;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    if (a < 255) return `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(2)})`;
    return `rgb(${r}, ${g}, ${b})`;
  } catch {
    return null;
  }
}

function colorToString(color: Color, format: Format) {
  const hasAlpha = color.getChannelValue('alpha') < 1;
  if (format === 'hex') return color.toString(hasAlpha ? 'hexa' : 'hex');
  if (format === 'rgb') return color.toString(hasAlpha ? 'rgba' : 'rgb');
  return color.toString(hasAlpha ? 'hsla' : 'hsl');
}

function resolveCssVariable(el: HTMLElement, value: string): string | null {
  const prev = el.style.color;
  el.style.color = value;
  const computed = getComputedStyle(el).color;
  el.style.color = prev;
  return normalizeComputedColor(computed);
}

interface UseColorValueOptions {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onChangeEnd?: (value: string) => void;
  format?: Format;
}

export function useColorValue({
  value: controlledValue,
  defaultValue = '',
  onChange,
  onChangeEnd,
  format = 'hex',
}: UseColorValueOptions) {
  const isControlled = controlledValue !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const rawValue = isControlled ? controlledValue : internalValue;

  const isCssVariable = CSS_VAR_RE.test(rawValue);

  const [resolveEl, setResolveEl] = useState<HTMLElement | null>(null);
  const resolveRef: RefCallback<HTMLElement> = useCallback((el) => {
    setResolveEl(el);
  }, []);

  const [resolvedCssColor, setResolvedCssColor] = useState<string | null>(null);

  useEffect(() => {
    if (!isCssVariable) {
      setResolvedCssColor(null);
      return;
    }
    if (!resolveEl) return;
    setResolvedCssColor(resolveCssVariable(resolveEl, rawValue));
  }, [isCssVariable, rawValue, resolveEl]);

  const displayColor = isCssVariable ? resolvedCssColor : rawValue || null;

  const displayHex = useMemo(() => {
    if (!isCssVariable) return rawValue || '';
    if (!resolvedCssColor) return rawValue || '';
    const parsed = tryParseColor(resolvedCssColor);
    if (parsed) return colorToString(parsed, format);
    return resolvedCssColor;
  }, [isCssVariable, resolvedCssColor, rawValue, format]);

  const [pickerColor, setPickerColor] = useState<Color>(() => {
    const initial = controlledValue ?? defaultValue;
    const parsed = initial ? tryParseColor(initial) : null;
    return parsed?.toFormat('hsb') ?? DEFAULT_HSB;
  });

  const lastOutputRef = useRef(controlledValue ?? defaultValue ?? '');

  useEffect(() => {
    if (isCssVariable && resolvedCssColor) {
      const parsed = tryParseColor(resolvedCssColor);
      if (parsed) {
        setPickerColor(parsed.toFormat('hsb'));
      }
    }
  }, [isCssVariable, resolvedCssColor]);

  useEffect(() => {
    if (
      isControlled &&
      controlledValue !== lastOutputRef.current &&
      !CSS_VAR_RE.test(controlledValue)
    ) {
      const parsed = tryParseColor(controlledValue);
      if (parsed) {
        setPickerColor(parsed.toFormat('hsb'));
      }
    }
  }, [controlledValue, isControlled]);

  const setValue = useCallback(
    (newValue: string) => {
      lastOutputRef.current = newValue;
      if (!isControlled) {
        setInternalValue(newValue);
      }
      onChange?.(newValue);
    },
    [isControlled, onChange],
  );

  const handleColorChange = useCallback(
    (color: Color) => {
      setPickerColor(color);
      const str = colorToString(color, format);
      setValue(str);
    },
    [format, setValue],
  );

  const handleColorChangeEnd = useCallback(
    (color: Color) => {
      const str = colorToString(color, format);
      lastOutputRef.current = str;
      if (!isControlled) {
        setInternalValue(str);
      }
      onChangeEnd?.(str);
    },
    [format, isControlled, onChangeEnd],
  );

  const previewHexInput = useCallback(
    (inputValue: string) => {
      const parsed = tryParseColor(inputValue);
      if (parsed) {
        setPickerColor(parsed.toFormat('hsb'));
        setValue(colorToString(parsed, format));
      } else if (CSS_VAR_RE.test(inputValue)) {
        setValue(inputValue);
      }
    },
    [format, setValue],
  );

  const commitHexInput = useCallback(
    (inputValue: string) => {
      if (CSS_VAR_RE.test(inputValue)) {
        setValue(inputValue);
        onChangeEnd?.(inputValue);
        return;
      }
      const parsed = tryParseColor(inputValue);
      if (parsed) {
        const str = colorToString(parsed, format);
        setValue(str);
        setPickerColor(parsed.toFormat('hsb'));
        onChangeEnd?.(str);
      }
    },
    [format, setValue, onChangeEnd],
  );

  const handlePresetSelect = useCallback(
    (presetValue: string) => {
      const color = tryParseColor(presetValue);
      if (color) {
        const str = colorToString(color, format);
        setValue(str);
        setPickerColor(color.toFormat('hsb'));
        onChangeEnd?.(str);
        return;
      }
      if (CSS_VAR_RE.test(presetValue) && resolveEl) {
        const resolved = resolveCssVariable(resolveEl, presetValue);
        if (resolved) {
          setResolvedCssColor(resolved);
          const parsed = tryParseColor(resolved);
          if (parsed) {
            setPickerColor(parsed.toFormat('hsb'));
          }
        }
      }
      setValue(presetValue);
      onChangeEnd?.(presetValue);
    },
    [format, setValue, onChangeEnd, resolveEl],
  );

  const clear = useCallback(() => {
    lastOutputRef.current = '';
    if (!isControlled) {
      setInternalValue('');
    }
    setPickerColor(DEFAULT_HSB);
    setResolvedCssColor(null);
    onChange?.('');
    onChangeEnd?.('');
  }, [isControlled, onChange, onChangeEnd]);

  return {
    rawValue,
    pickerColor,
    isCssVariable,
    displayColor,
    displayHex,
    resolveRef,
    handleColorChange,
    handleColorChangeEnd,
    previewHexInput,
    commitHexInput,
    handlePresetSelect,
    clear,
  };
}
