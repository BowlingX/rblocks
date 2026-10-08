'use client'

import type { ComponentProps, ReactNode } from 'react'
import { Suspense, useState, useLayoutEffect } from 'react'

import { X } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'

import { Body } from './dialog-body.js'
import { Header } from './dialog-header.js'
import { messages } from './dialog-lazy-window.lang.js'
import { Loading } from './dialog-loading.js'
import { Root } from './dialog-root.js'
import { Close } from './dialog-title.js'
import { Window } from './dialog-window.js'

export interface LazyWindowProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Dialog heading, also announced as the accessible title. */
  title: ReactNode
  /** `Dialog.Banner` below the header, for a notice about the whole dialog. */
  banner?: ReactNode
  size?: ComponentProps<typeof Window>['size']
  /** Class applied to the dialog body, e.g. for scroll constraints. */
  bodyClassName?: string
  /** See `Dialog.Body`. */
  fill?: boolean
  /** Focus target when the dialog closes; defaults to the previously focused element. */
  finalFocus?: ComponentProps<typeof Window>['finalFocus']
  /** Shown while `children` load. */
  fallback?: ReactNode
  children: ReactNode
}

/**
 * Controlled dialog window for lazily loaded content: a titled header with a
 * close button and a body that mounts `children` behind a loading fallback
 * only once the dialog first opens.
 */
export function LazyWindow({
  open,
  onOpenChange,
  title,
  banner,
  size = 'lg',
  bodyClassName,
  fill,
  finalFocus,
  fallback,
  children,
}: LazyWindowProps) {
  const intl = useIntl()
  const [hasOpened, setHasOpened] = useState(false)

  useLayoutEffect(() => {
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
        {banner}
        <Body className={bodyClassName} fill={fill}>
          <Suspense fallback={fallback ?? <Loading />}>
            {hasOpened ? children : null}
          </Suspense>
        </Body>
      </Window>
    </Root>
  )
}
