import {
  createElement,
  type ComponentPropsWithRef,
  type ElementType,
  type ReactElement,
  type Ref,
} from 'react'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cva, cx } from 'cva'

import { truncate as truncateStyle } from '#ui/shared/truncate.js'

import styles from './styles.module.css'

type Heading = 'heading1' | 'heading2' | 'heading3'
type Copy = 'body' | 'secondary' | 'success' | 'error'
type Monospace = 'mono' | 'mono-secondary'
type Variant = Heading | Copy | Monospace

type TextSize = 'sm' | 'md' | 'lg'

const text = cva({
  base: styles['root'],
  variants: {
    variant: {
      heading1: styles['heading1'],
      heading2: styles['heading2'],
      heading3: styles['heading3'],
      body: styles['body'],
      secondary: styles['secondary'],
      success: styles['success'],
      error: styles['error'],
      mono: styles['mono'],
      'mono-secondary': styles['monoSecondary'],
    },
    size: {
      sm: styles['sm'],
      md: styles['md'],
      lg: styles['lg'],
    },
    bold: {
      true: styles['bold'],
    },
    leading: {
      tight: styles['leadingTight'],
    },
    truncate: {
      true: truncateStyle(),
    },
  },
})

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

const headingVariants = new Set<Variant>(['heading1', 'heading2', 'heading3'])

type CommonProps = {
  truncate?: boolean
  className?: string
  children?: React.ReactNode
  /**
   * Allows you to replace the default rendered element with your own.
   * @see https://base-ui.com/react/handbook/composition
   */
  render?:
    | ReactElement<ComponentPropsWithRef<ElementType>>
    | ((props: ComponentPropsWithRef<ElementType>) => ReactElement)
  ref?: Ref<Element>
}

type HeadingVariantProps = {
  variant: Heading
  size?: never
  bold?: never
  leading?: never
}

type CopyVariantProps = {
  variant?: Copy
  size?: TextSize
  bold?: boolean
  /** `tight` for stacked lines, e.g. a name above an email. */
  leading?: 'tight'
}

type MonospaceVariantProps = {
  variant: Monospace
  size?: TextSize
  bold?: never
  leading?: 'tight'
}

type TextProps = CommonProps &
  (HeadingVariantProps | CopyVariantProps | MonospaceVariantProps)

export function Text({
  variant = 'body',
  size,
  bold,
  leading,
  truncate,
  render,
  className,
  children,
  ref,
  ...rest
}: TextProps) {
  const isHeading = headingVariants.has(variant as Variant)
  const resolvedSize: TextSize | undefined = isHeading
    ? undefined
    : (size ?? 'md')

  const classes = cx(
    text({
      variant,
      size: resolvedSize,
      bold: bold ? true : undefined,
      leading,
      truncate: truncate ? true : undefined,
    }),
    className,
  )

  return useRender({
    render: render ?? createElement(defaultElements[variant as Variant]),
    ref,
    props: mergeProps<'span'>(rest as ComponentPropsWithRef<'span'>, {
      className: classes,
      children,
    }),
  })
}
