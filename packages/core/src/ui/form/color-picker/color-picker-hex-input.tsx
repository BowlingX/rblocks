'use client'

import {
  type ChangeEvent,
  type KeyboardEvent,
  memo,
  useCallback,
  useEffect,
  useState,
} from 'react'

import { Input } from '#ui/form/input'

import styles from './color-picker-hex-input.module.css'
import { ColorSwatch } from './color-swatch.js'

interface ColorPickerHexInputProps {
  displayHex: string
  displayColor: string | null
  matchedSwatch: string | undefined
  disabled?: boolean
  onPreview: (hex: string) => void
  onCommit: (hex: string) => void
}

export const ColorPickerHexInput = memo(function ColorPickerHexInput({
  displayHex,
  displayColor,
  matchedSwatch,
  disabled,
  onPreview,
  onCommit,
}: ColorPickerHexInputProps) {
  const [inputText, setInputText] = useState(displayHex)
  const [isInputFocused, setIsInputFocused] = useState(false)

  useEffect(() => {
    if (!isInputFocused) {
      setInputText(displayHex)
    }
  }, [displayHex, isInputFocused])

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value
      setInputText(val)
      onPreview(val)
    },
    [onPreview],
  )

  const handleBlur = useCallback(() => {
    setIsInputFocused(false)
    onCommit(inputText)
  }, [onCommit, inputText])

  const handleFocus = useCallback(() => {
    setIsInputFocused(true)
  }, [])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        onCommit(inputText)
        e.currentTarget.blur()
      }
    },
    [onCommit, inputText],
  )

  return (
    <Input
      disabled={disabled}
      wrapperClassName={styles['hexInputWrapper']}
      className={styles['hexInput']}
      value={isInputFocused ? inputText : (matchedSwatch ?? displayHex)}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      startAdornment={<ColorSwatch color={displayColor} />}
      placeholder="#000000"
    />
  )
})
