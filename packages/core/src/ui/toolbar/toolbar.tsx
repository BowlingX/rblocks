'use client'

import type { ComponentProps } from 'react'

import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar'
import { clsx } from 'clsx'

import styles from './styles.module.css'

interface RootProps extends ComponentProps<typeof BaseToolbar.Root> {}

function Root({ className, ...props }: RootProps) {
  return (
    <BaseToolbar.Root className={clsx(styles['root'], className)} {...props} />
  )
}

interface GroupProps extends ComponentProps<typeof BaseToolbar.Group> {}

function Group({ className, ...props }: GroupProps) {
  return (
    <BaseToolbar.Group
      className={clsx(styles['group'], className)}
      {...props}
    />
  )
}

const Button = BaseToolbar.Button

interface SeparatorProps extends ComponentProps<typeof BaseToolbar.Separator> {}

function Separator({ className, ...props }: SeparatorProps) {
  return (
    <BaseToolbar.Separator
      className={clsx(styles['separator'], className)}
      {...props}
    />
  )
}

export const Toolbar = { Root, Group, Button, Separator }

export type { RootProps, GroupProps, SeparatorProps }
