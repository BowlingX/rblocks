import type { ComponentProps } from 'react'

import { FormPane } from '#ui/form/form-pane'

import styles from './styles.module.css'

type AuthCardSkeletonProps = Pick<
  ComponentProps<typeof FormPane.Skeleton>,
  'rows' | 'labelPosition'
>

/** Auth card placeholder while the public login options load. */
export const AuthCardSkeleton = (props: AuthCardSkeletonProps) => (
  <FormPane.Skeleton {...props} actions={1} className={styles['card']} />
)
