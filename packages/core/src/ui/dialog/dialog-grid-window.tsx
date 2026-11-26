'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import { Button } from '#ui/button'

import { Body } from './dialog-body.js'
import { Footer } from './dialog-footer.js'
import { Header } from './dialog-header.js'
import { messages } from './dialog-lazy-window.lang.js'
import { Root } from './dialog-root.js'
import { Close } from './dialog-title.js'
import { Window } from './dialog-window.js'
import styles from './styles.module.css'

interface GridWindowProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenChangeComplete?: (open: boolean) => void
  title: string
  /** Rendered between header and body, usually a `Dialog.Banner`. */
  banner?: ReactNode
  /** Rendered at the start of the footer, opposite the close button. */
  actions?: ReactNode
  /** A `DataGrid.Root` with `fill`, plus any dialogs it opens. */
  children: ReactNode
}

/** A browse dialog around one data grid: fixed-height body, closed from the footer. */
export function GridWindow({
  open,
  onOpenChange,
  onOpenChangeComplete,
  title,
  banner,
  actions,
  children,
}: GridWindowProps) {
  const intl = useIntl()
  return (
    <Root
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <Window size="wide">
        <Header title={title} />
        {banner}
        <Body className={styles['gridBody']}>{children}</Body>
        <Footer>
          {actions ? (
            <div className={styles['footerStart']}>{actions}</div>
          ) : null}
          <Close
            render={
              <Button variant="ghost" size="sm">
                {intl.formatMessage(messages.close)}
              </Button>
            }
          />
        </Footer>
      </Window>
    </Root>
  )
}
