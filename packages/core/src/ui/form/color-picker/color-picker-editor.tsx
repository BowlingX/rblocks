'use client'

import { memo } from 'react'

import { cx } from 'cva'
import { ColorArea, type Color } from 'react-aria-components/ColorArea'
import { ColorSlider } from 'react-aria-components/ColorSlider'
import { ColorThumb } from 'react-aria-components/ColorThumb'
import { SliderTrack } from 'react-aria-components/Slider'

import { checkerboard } from './checkerboard.js'
import styles from './color-picker-editor.module.css'

interface ColorPickerEditorProps {
  color: Color
  onChange: (color: Color) => void
  disabled?: boolean
}

export const ColorPickerEditor = memo(function ColorPickerEditor({
  color,
  onChange,
  disabled,
}: ColorPickerEditorProps) {
  return (
    <>
      <ColorArea
        isDisabled={disabled}
        className={styles['colorArea']}
        value={color}
        onChange={onChange}
        xChannel="saturation"
        yChannel="brightness"
      >
        <ColorThumb className={styles['colorThumb']} />
      </ColorArea>
      <ColorSlider
        isDisabled={disabled}
        className={styles['hueSlider']}
        channel="hue"
        value={color}
        onChange={onChange}
      >
        <SliderTrack className={styles['hueSliderTrack']}>
          <ColorThumb className={styles['sliderThumb']} />
        </SliderTrack>
      </ColorSlider>
      <ColorSlider
        isDisabled={disabled}
        className={cx(styles['alphaSlider'], checkerboard())}
        channel="alpha"
        value={color}
        onChange={onChange}
      >
        <SliderTrack className={styles['alphaSliderTrack']}>
          <ColorThumb className={styles['sliderThumb']} />
        </SliderTrack>
      </ColorSlider>
    </>
  )
})
