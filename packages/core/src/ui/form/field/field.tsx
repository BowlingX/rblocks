import { Field as BaseField } from '@base-ui/react/field'
import clsx from 'clsx'
import { Info, TriangleAlert } from 'lucide-react'
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useState,
} from 'react'
import { Input } from '#ui/form/input'
import { Tooltip } from '#ui/tooltip'
import styles from './styles.module.css'

export interface Props extends Omit<BaseField.Root.Props, 'children'> {
  label: ReactNode
  helperText?: ReactNode
  render?: BaseField.Control.Props['render']
  controlProps?: Omit<BaseField.Control.Props, 'render'>
  labelProps?: Omit<BaseField.Label.Props, 'render'>
  /** Externally controlled error message. When provided (including null),
   * bypasses base-ui's validation lifecycle and displays the error directly. */
  error?: string | null
  suffix?: ReactNode
  /** The control you want to render */
  children?: ReactNode
}

const FieldContext = createContext<{ focused: boolean }>({
  focused: false,
})

const triggerProps = { tabIndex: -1, 'aria-label': 'Error message' } as const

const FieldError = () => {
  const { focused } = use(FieldContext)
  const [opened, setOpened] = useState(false)
  return (
    <BaseField.Error className={styles['error']}>
      <Tooltip
        open={opened || focused}
        onOpenChange={(open) => {
          setOpened(open)
        }}
        triggerProps={triggerProps}
        trigger={<TriangleAlert className={styles['errorIcon']} />}
      >
        <BaseField.Validity>{(state) => state.error}</BaseField.Validity>
      </Tooltip>
    </BaseField.Error>
  )
}

const ControlledFieldError = ({ error }: { error: string }) => {
  const { focused } = use(FieldContext)
  const [opened, setOpened] = useState(false)
  return (
    <div className={styles['error']}>
      <Tooltip
        open={opened || focused}
        onOpenChange={(open) => {
          setOpened(open)
        }}
        triggerProps={triggerProps}
        trigger={<TriangleAlert className={styles['errorIcon']} />}
      >
        {error}
      </Tooltip>
    </div>
  )
}

type Renderer<T> = T extends Function ? T : never

type RootRenderFunction = Renderer<
  ComponentProps<typeof BaseField.Root>['render']
>

const fieldTriggerProps = { 'aria-label': 'Helper text' } as const
const fieldPortalProps = { keepMounted: true } as const

export function FieldLabel({
  children,
  helperText,
  suffix,
  className,
  ...props
}: ComponentProps<'label'> & { helperText?: ReactNode; suffix?: ReactNode }) {
  return (
    <label {...props} className={clsx(styles['label'], className)}>
      <span
        className={styles['labelText']}
        title={typeof children === 'string' ? children : undefined}
      >
        {children}
      </span>
      {helperText && (
        <Tooltip
          triggerProps={fieldTriggerProps}
          portalProps={fieldPortalProps}
          trigger={<Info className={styles['helperIcon']} />}
        >
          {helperText}
        </Tooltip>
      )}
      {suffix}
    </label>
  )
}

const rootRenderer: RootRenderFunction = ({ children, ...rest }) => {
  return (
    <FieldContext
      value={{
        focused: Object.hasOwn(rest, 'data-focused'),
      }}
    >
      <div {...rest}>{children}</div>
    </FieldContext>
  )
}

export function Field({
  label,
  helperText,
  controlProps,
  labelProps,
  render = <Input type="text" />,
  children,
  error,
  suffix,
  ...rest
}: Props) {
  const hasControlledError = error !== undefined

  return (
    <BaseField.Root
      render={rootRenderer}
      className={styles['root']}
      {...(hasControlledError ? { invalid: !!error } : {})}
      {...rest}
    >
      <BaseField.Label
        render={<FieldLabel helperText={helperText} suffix={suffix} />}
        {...labelProps}
      >
        {label}
      </BaseField.Label>
      <div className={styles['controlWrapper']}>
        {children ? (
          children
        ) : (
          <BaseField.Control render={render} {...controlProps} />
        )}
        {hasControlledError ? (
          error && <ControlledFieldError error={error} />
        ) : (
          <FieldError />
        )}
      </div>
    </BaseField.Root>
  )
}
