'use client'

import { useCallback } from 'react'

import { Plus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
import { Menu } from '#ui/menu'
import { WithTooltip } from '#ui/tooltip'
import {
  VIEWPORT_PRESET_BY_ID,
  type ViewportPreset,
} from '#ui/viewport-presets'
import { missingViewports, type ViewportPresetId } from '#viewport'

import { messages } from './frames.lang.js'
import { addFrame, useStoredFrames } from './stored-frames.js'

interface AddFrameButtonProps {
  /** Called with the id of the frame it added. */
  onAdd?: (id: string) => void
}

function AddFrameItem({
  id,
  icon: Icon,
  label,
  onAdd,
}: ViewportPreset & { onAdd: (viewport: ViewportPresetId) => void }) {
  const intl = useIntl()
  const add = useCallback(() => onAdd(id), [id, onAdd])
  return (
    <Menu.Item icon={<Icon />} onClick={add}>
      {intl.formatMessage(label)}
    </Menu.Item>
  )
}

/** Adds a frame of a missing viewport: the only one at once, one of several from a menu. Nothing on a full canvas. */
export function AddFrameButton({ onAdd }: AddFrameButtonProps) {
  const intl = useIntl()
  const missing = missingViewports(useStoredFrames())
  const add = useCallback(
    (viewport: ViewportPresetId) => {
      const added = addFrame(viewport)
      if (added) onAdd?.(added)
    },
    [onAdd],
  )
  const [first, ...others] = missing
  const addFirst = useCallback(() => first && add(first), [add, first])
  if (!first) return null
  if (others.length > 0) {
    return (
      <Menu.IconMenu icon={<Plus />} label={intl.formatMessage(messages.add)}>
        {missing.map((viewport) => (
          <AddFrameItem
            key={viewport}
            {...VIEWPORT_PRESET_BY_ID[viewport]}
            onAdd={add}
          />
        ))}
      </Menu.IconMenu>
    )
  }
  const label = intl.formatMessage(messages.addViewport, {
    name: intl.formatMessage(VIEWPORT_PRESET_BY_ID[first].label),
  })
  return (
    <WithTooltip
      label={label}
      render={
        <IconButton aria-label={label} onClick={addFirst}>
          <Plus />
        </IconButton>
      }
    />
  )
}
