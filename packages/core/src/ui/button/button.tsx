import type { ComponentProps, ReactNode, Ref } from 'react'

import { Button as BaseButton } from '@base-ui/react/button'
import { cva, cx, type VariantProps } from 'cva'

import { iconBox } from '#ui/shared/icon-box.js'

import styles from './styles.module.css'

const button = cva({
  base: styles['root'],
  variants: {
    variant: {
      primary: styles['primary'],
      secondary: styles['secondary'],
      ghost: styles['ghost'],
      muted: styles['muted'],
      danger: styles['danger'],
    },
    size: {
      sm: styles['sm'],
      md: styles['md'],
    },
  },
  defaultVariants: {
    variant: 'secondary',
    size: 'md',
  },
})

type ButtonVariants = VariantProps<typeof button>

interface ButtonProps
  extends ComponentProps<typeof BaseButton>, ButtonVariants {
  /** Icon to display before the label */
  startIcon?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

function Button({
  variant,
  size,
  startIcon,
  disabled,
  className,
  children,
  ref,
  ...rest
}: ButtonProps) {
  return (
    <BaseButton
      ref={ref}
      disabled={disabled}
      className={cx(button({ variant, size }), className)}
      {...rest}
    >
      {startIcon && <span className={iconBox({ size })}>{startIcon}</span>}
      {children}
    </BaseButton>
  )
}

export { Button, type ButtonProps }
