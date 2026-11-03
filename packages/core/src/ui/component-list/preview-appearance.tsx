'use client'

import { memo, useCallback, useMemo, useState } from 'react'

import { Moon, Sun } from 'lucide-react'
import { useIntl } from 'react-intl'

import { useResolvedColorScheme } from '#ui/theme'
import { ToggleButton } from '#ui/toggle-button'
import { ToggleGroup } from '#ui/toggle-group'
import { VIEWPORT_PRESETS } from '#ui/viewport-presets'
import { type ViewportPresetId, viewportFrame } from '#viewport'

import { messages } from './component-list.lang.js'
import styles from './styles.module.css'

type ColorScheme = 'light' | 'dark'

export function usePreviewAppearance() {
  const [viewport, setViewport] = useState<ViewportPresetId>('desktop')
  const ambientScheme = useResolvedColorScheme()
  const [schemeOverride, setSchemeOverride] = useState<ColorScheme | null>(null)
  const { width, height } = viewportFrame(viewport)
  return {
    viewport,
    viewportWidth: width,
    viewportHeight: height,
    colorScheme: schemeOverride ?? ambientScheme,
    setViewport,
    setColorScheme: setSchemeOverride,
  }
}

interface PreviewAppearanceControlsProps {
  viewport: ViewportPresetId
  colorScheme: ColorScheme
  onViewportChange: (viewport: ViewportPresetId) => void
  onColorSchemeChange: (colorScheme: ColorScheme) => void
}

export const PreviewAppearanceControls = memo(
  function PreviewAppearanceControls({
    viewport,
    colorScheme,
    onViewportChange,
    onColorSchemeChange,
  }: PreviewAppearanceControlsProps) {
    const intl = useIntl()
    const viewportValue = useMemo(() => [viewport], [viewport])

    const handleViewportChange = useCallback(
      (value: string[]) => {
        if (value.length > 0) {
          onViewportChange(value[0] as ViewportPresetId)
        }
      },
      [onViewportChange],
    )

    const handleColorSchemeToggle = useCallback(
      (pressed: boolean) => {
        onColorSchemeChange(pressed ? 'dark' : 'light')
      },
      [onColorSchemeChange],
    )

    return (
      <div className={styles['headerControls']}>
        <ToggleGroup.Root
          value={viewportValue}
          onValueChange={handleViewportChange}
        >
          {VIEWPORT_PRESETS.map((preset) => {
            const PresetIcon = preset.icon
            return (
              <ToggleGroup.Item
                key={preset.id}
                value={preset.id}
                icon={<PresetIcon />}
                aria-label={intl.formatMessage(preset.label)}
              />
            )
          })}
        </ToggleGroup.Root>
        <div className={styles['separator']} />
        <ToggleButton
          pressed={colorScheme === 'dark'}
          onPressedChange={handleColorSchemeToggle}
          icon={<Sun />}
          activeIcon={<Moon />}
          aria-label={intl.formatMessage(messages.toggleDarkMode)}
        />
      </div>
    )
  },
)
