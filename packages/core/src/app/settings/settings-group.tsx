import type { ReactNode } from 'react'

import { Text } from '#ui/text'

import layout from './settings-layout.module.css'

/** A titled group of controls within a settings tab. */
export function SettingsGroup({
  title,
  children,
}: {
  title: ReactNode
  children: ReactNode
}) {
  return (
    <div className={layout['subsection']}>
      <Text variant="heading3" className={layout['subsectionTitle']}>
        {title}
      </Text>
      {children}
    </div>
  )
}
