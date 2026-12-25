'use client'

import type { ReactNode, Ref } from 'react'

import { ErrorsPopoverTrigger } from '#ui/form/json-form/theme/templates/error-list'
import { Panel } from '#ui/panel'
import { PopoverStackBack } from '#ui/popover-stack'
import { Text } from '#ui/text'

interface FieldsPageProps {
  title: string
  description?: ReactNode
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

/** A page of nested fields with the form's errors in its header, which lead to any other field. */
export function FieldsPage({
  title,
  description,
  children,
  ref,
}: FieldsPageProps) {
  return (
    <Panel.Root ref={ref}>
      <Panel.Header
        title={title}
        prefix={<PopoverStackBack />}
        suffix={<ErrorsPopoverTrigger />}
      />
      <Panel.Body gap="sm">
        {description && (
          <Text variant="secondary" size="sm" render={<div />}>
            {description}
          </Text>
        )}
        {children}
      </Panel.Body>
    </Panel.Root>
  )
}
