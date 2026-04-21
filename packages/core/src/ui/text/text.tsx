import { type ComponentPropsWithoutRef, type ElementType } from 'react'

import { clsx } from 'clsx'

import styles from './styles.module.css'

type Heading = 'heading1' | 'heading2' | 'heading3'
type Copy = 'body' | 'secondary' | 'success' | 'error'
type Monospace = 'mono' | 'mono-secondary'

type TextSize = 'sm' | 'base' | 'lg'

type HeadingVariantProps = {
  variant: Heading
  size?: never
  bold?: never
}

type CopyVariantProps = {
  variant?: Copy
  size?: TextSize
  bold?: boolean
}

type MonospaceVariantProps = {
  variant: Monospace
  size?: TextSize
  bold?: never
}

type VariantProps =
  | HeadingVariantProps
  | CopyVariantProps
  | MonospaceVariantProps

type TextProps<T extends ElementType = 'span'> = VariantProps & {
  as?: T
  truncate?: boolean
  className?: string
  children?: React.ReactNode
} & Omit<ComponentPropsWithoutRef<T>, 'className' | 'children'>

type Variant = Heading | Copy | Monospace

const variantStyles: Record<Variant, string | undefined> = {
  heading1: styles['heading1'],
  heading2: styles['heading2'],
  heading3: styles['heading3'],
  body: styles['body'],
  secondary: styles['secondary'],
  success: styles['success'],
  error: styles['error'],
  mono: styles['mono'],
  'mono-secondary': styles['monoSecondary'],
}

const sizeStyleMap: Record<TextSize, string | undefined> = {
  sm: styles['sm'],
  base: styles['base'],
  lg: styles['lg'],
}

const defaultElements: Record<Variant, ElementType> = {
  heading1: 'h1',
  heading2: 'h2',
  heading3: 'h3',
  body: 'p',
  secondary: 'p',
  success: 'p',
  error: 'p',
  mono: 'span',
  'mono-secondary': 'span',
}

const headingVariants = new Set<string>(['heading1', 'heading2', 'heading3'])

export function Text<T extends ElementType = 'span'>({
  variant = 'body',
  size = 'base',
  bold,
  truncate,
  as,
  className,
  children,
  ...rest
}: TextProps<T>) {
  const Component = as ?? defaultElements[variant]

  const isHeading = headingVariants.has(variant)

  return (
    <Component
      className={clsx(
        styles['root'],
        variantStyles[variant],
        !isHeading && sizeStyleMap[size],
        bold && styles['bold'],
        truncate && styles['truncate'],
        className,
      )}
      {...rest}
    >
      {children}
    </Component>
  )
}
