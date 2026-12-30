'use client'

import type { ComponentProps } from 'react'

import { useIntl } from 'react-intl'

import { BlockListbox } from '#tiptap/block-catalog'
import { popupSurface } from '#ui/form/popup-surface.js'
import { menuItemSurface } from '#ui/menu'
import { keepFocus } from '#utils/keep-focus.js'

import { messages } from './richtext-slash-menu.lang.js'
import styles from './richtext-slash-menu.module.css'

interface SlashMenuPopupProps extends Omit<
  ComponentProps<typeof BlockListbox>,
  'label' | 'emptyLabel'
> {
  onClose: () => void
}

/** The blocks to choose from above a row that closes the menu; the text keeps the focus. */
export function SlashMenuPopup({ onClose, ...listbox }: SlashMenuPopupProps) {
  const intl = useIntl()
  return (
    <div
      role="presentation"
      className={popupSurface({ list: true, class: styles['popup'] })}
      onMouseDown={keepFocus}
    >
      <BlockListbox
        label={intl.formatMessage(messages.insertBlock)}
        emptyLabel={intl.formatMessage(messages.noResults)}
        {...listbox}
      />
      <button
        type="button"
        tabIndex={-1}
        className={menuItemSurface({ class: styles['close'] })}
        onClick={onClose}
      >
        {intl.formatMessage(messages.closeMenu)}
        <span aria-hidden>esc</span>
      </button>
    </div>
  )
}
