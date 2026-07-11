'use client'

import type { ComponentProps, Ref } from 'react'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cx } from 'cva'

import styles from './styles.module.css'

interface VisuallyHiddenProps extends ComponentProps<'span'> {
  /** Replace the rendered element or compose it with another component */
  render?: useRender.RenderProp
  ref?: Ref<HTMLElement>
}

/** Hides its content visually while keeping it available to assistive technology. */
export function VisuallyHidden({
  render,
  className,
  ref,
  ...rest
}: VisuallyHiddenProps) {
  return useRender({
    render,
    ref,
    defaultTagName: 'span',
    props: mergeProps<'span'>(rest, {
      className: cx(styles['root'], className),
    }),
  })
}
