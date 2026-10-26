'use client'

import type { ComponentProps } from 'react'
import { createContext, useMemo } from 'react'

import type { ComponentPreview } from '#ui/component-preview'

interface ComponentListItemSettings extends Pick<
  ComponentProps<typeof ComponentPreview>,
  'viewportWidth' | 'viewportHeight' | 'colorScheme'
> {
  onDragStart?: (type: string) => void
  onDragEnd?: () => void
  onSelectType?: (type: string) => void
  isTypeSelectable?: (type: string) => boolean
}

export const ComponentListItemContext =
  createContext<ComponentListItemSettings>({})

export function useComponentListItemSettings({
  viewportWidth,
  viewportHeight,
  colorScheme,
  onDragStart,
  onDragEnd,
  onSelectType,
  isTypeSelectable,
}: ComponentListItemSettings): ComponentListItemSettings {
  return useMemo(
    () => ({
      viewportWidth,
      viewportHeight,
      colorScheme,
      onDragStart,
      onDragEnd,
      onSelectType,
      isTypeSelectable,
    }),
    [
      viewportWidth,
      viewportHeight,
      colorScheme,
      onDragStart,
      onDragEnd,
      onSelectType,
      isTypeSelectable,
    ],
  )
}
