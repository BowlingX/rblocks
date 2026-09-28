'use client'

import { Fragment } from 'react'

import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'
import { Shortcut } from '#ui/kbd'
import {
  type ShortcutDefinition,
  bindingsOf,
  shortcutGroups,
  shortcuts,
} from '#ui/shortcuts'
import { Text } from '#ui/text'

import styles from './styles.module.css'

function ShortcutRow({ shortcut }: { shortcut: ShortcutDefinition }) {
  const intl = useIntl()
  return (
    <div className={styles['row']}>
      <Text render={<dt />} size="sm">
        {intl.formatMessage(shortcut.label)}
      </Text>
      <dd className={styles['keys']}>
        {bindingsOf(shortcut).map((keys, index) => (
          <Fragment key={keys}>
            {index > 0 && (
              <Text variant="secondary" size="sm" render={<span />}>
                /
              </Text>
            )}
            <Shortcut keys={keys} />
          </Fragment>
        ))}
      </dd>
    </div>
  )
}

/** Every catalog shortcut, grouped by the scope it applies in. */
function ShortcutList() {
  const intl = useIntl()
  return (
    <div className={styles['groups']}>
      {shortcutGroups.map((group) => (
        <section key={group.id} className={styles['group']}>
          <Text variant="heading3" className={styles['groupTitle']}>
            {intl.formatMessage(group.label)}
          </Text>
          <dl className={styles['list']}>
            {group.shortcuts.map((shortcut) => (
              <ShortcutRow key={shortcut.keys} shortcut={shortcut} />
            ))}
          </dl>
        </section>
      ))}
    </div>
  )
}

interface ShortcutsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ShortcutsDialog({ open, onOpenChange }: ShortcutsDialogProps) {
  const intl = useIntl()
  return (
    <Dialog.LazyWindow
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(shortcuts.showShortcuts.label)}
      size="lg"
    >
      <ShortcutList />
    </Dialog.LazyWindow>
  )
}
