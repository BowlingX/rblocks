'use client'

import type { ComponentProps, ReactNode } from 'react'

import { FormattedMessage } from 'react-intl'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'

import { Body } from './dialog-body.js'
import { Footer } from './dialog-footer.js'
import { messages } from './dialog-step-failure.lang.js'

interface StepFailureProps {
  /** Why the step failed */
  children: ReactNode
  variant?: ComponentProps<typeof Alert>['variant']
  onRetry: () => void
  onCancel: () => void
}

/** Body and footer of a step that failed: the reason replaces the step, with cancel and retry. */
export function StepFailure({
  children,
  variant = 'destructive',
  onRetry,
  onCancel,
}: StepFailureProps) {
  return (
    <>
      <Body>
        <Alert variant={variant}>{children}</Alert>
      </Body>
      <Footer>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          <FormattedMessage {...messages.cancel} />
        </Button>
        <Button type="button" variant="primary" size="sm" onClick={onRetry}>
          <FormattedMessage {...messages.tryAgain} />
        </Button>
      </Footer>
    </>
  )
}
