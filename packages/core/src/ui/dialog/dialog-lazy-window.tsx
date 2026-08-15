'use client'

import type { ComponentProps, ReactNode } from 'react'
import { Suspense, useState } from 'react'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { X } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
import { Spinner } from '#ui/spinner'
import { surfaceLazyFallback } from '#ui/surface'

import { Body } from './dialog-body.js'
import { Header } from './dialog-header.js'
import { messages } from './dialog-lazy-window.lang.js'
import { Root } from './dialog-root.js'
import { Close } from './dialog-title.js'
import { Window } from './dialog-window.js'

export interface LazyWindowProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Dialog heading, also announced as the accessible title. */
  title: ReactNode
  size?: ComponentProps<typeof Window>['size']
  /** Class applied to the dialog body, e.g. for scroll constraints. */
  bodyClassName?: string
  /** Focus target when the dialog closes; defaults to the previously focused element. */
  finalFocus?: ComponentProps<typeof Window>['finalFocus']
  children: ReactNode
}

/**
 * Controlled dialog window for lazily loaded content: a titled header with a
 * close button and a body that mounts `children` behind a spinner fallback
 * only once the dialog first opens.
 */
export function LazyWindow({
  open,
  onOpenChange,
  title,
  size = 'lg',
  bodyClassName,
  finalFocus,
  children,
}: LazyWindowProps) {
  const intl = useIntl()
  const [hasOpened, setHasOpened] = useState(false)

  useIsoLayoutEffect(() => {
    if (open) setHasOpened(true)
  }, [open])

  return (
    <Root open={open} onOpenChange={onOpenChange}>
      <Window size={size} finalFocus={finalFocus}>
        <Header
          title={title}
          suffix={
            <Close
              render={
                <IconButton
                  variant="ghost"
                  size="sm"
                  aria-label={intl.formatMessage(messages.close)}
                >
                  <X />
                </IconButton>
              }
            />
          }
        />
        <Body className={bodyClassName}>
          <Suspense
            fallback={
              <div className={surfaceLazyFallback()}>
                <Spinner />
              </div>
            }
          >
            {hasOpened ? children : null}
          </Suspense>
        </Body>
      </Window>
    </Root>
  )
}
