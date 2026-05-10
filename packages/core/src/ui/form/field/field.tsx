import {
  type ComponentProps,
  type ReactNode,
  createContext,
  use,
  useCallback,
  useMemo,
  useState,
} from 'react'

import type { ComponentRenderFn, HTMLProps } from '@base-ui/react/use-render'

import { Field as BaseField } from '@base-ui/react/field'
import { clsx } from 'clsx'
import { Info, TriangleAlert } from 'lucide-react'

import { Input } from '#ui/form/input'
import { Tooltip } from '#ui/tooltip'

import styles from './styles.module.css'

export interface Props extends Omit<BaseField.Root.Props, 'children'> {
  label: ReactNode
  helperText?: ReactNode
  render?: BaseField.Control.Props['render']
  controlProps?: Omit<BaseField.Control.Props, 'render'>
  labelProps?: Omit<BaseField.Label.Props, 'render'>
  /** Id of the focusable control — sets `htmlFor` on the label. */
  controlId?: string
  /** Externally controlled error message. Bypasses base-ui validation. */
  error?: string | null
  suffix?: ReactNode
  children?: ReactNode
}

const FieldContext = createContext<{ focused: boolean }>({
  focused: false,
})

const triggerProps = { tabIndex: -1, 'aria-label': 'Error message' } as const

// Keep mounted so screen readers can find error messages.
const portalProps = { keepMounted: true } as const

const FieldError = () => {
  const { focused } = use(FieldContext)
  const [opened, setOpened] = useState(false)
  const handleOpenChange = useCallback((open: boolean) => {
    setOpened(open)
  }, [])
  const renderError = useCallback<
    ComponentRenderFn<HTMLProps<HTMLDivElement>, BaseField.Error.State>
  >(
    ({ children, id, ...rest }, errorState) => {
      return errorState.valid ? (
        <></>
      ) : (
        <div {...rest}>
          <Tooltip
            open={opened || focused}
            onOpenChange={handleOpenChange}
            triggerProps={triggerProps}
            popupId={id}
            portalProps={portalProps}
            trigger={<TriangleAlert className={styles['errorIcon']} />}
          >
            {children}
          </Tooltip>
        </div>
      )
    },
    [opened, focused, handleOpenChange],
  )
  return <BaseField.Error className={styles['error']} render={renderError} />
}

const ControlledFieldError = ({ error }: { error: string }) => {
  const { focused } = use(FieldContext)
  const [opened, setOpened] = useState(false)
  const handleOpenChange = useCallback((open: boolean) => {
    setOpened(open)
  }, [])
  return (
    <div className={styles['error']}>
      <Tooltip
        open={opened || focused}
        onOpenChange={handleOpenChange}
        triggerProps={triggerProps}
        trigger={<TriangleAlert className={styles['errorIcon']} />}
      >
        {error}
      </Tooltip>
    </div>
  )
}

type RootRenderFunction = ComponentRenderFn<
  HTMLProps<HTMLDivElement>,
  BaseField.Root.State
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

type RootRenderProps = Parameters<RootRenderFunction>[0]

function FieldRootRenderer({
  children,
  rest,
}: {
  children: ReactNode
  rest: Omit<RootRenderProps, 'children'>
}) {
  const focused = Object.hasOwn(rest, 'data-focused')
  const contextValue = useMemo(() => ({ focused }), [focused])
  return (
    <FieldContext value={contextValue}>
      <div {...rest}>{children}</div>
    </FieldContext>
  )
}

const rootRenderer: RootRenderFunction = ({ children, ...rest }) => {
  return <FieldRootRenderer rest={rest}>{children}</FieldRootRenderer>
}

export function Field({
  label,
  helperText,
  controlProps,
  className,
  labelProps,
  controlId,
  render = <Input type="text" />,
  children,
  error,
  suffix,
  ...rest
}: Props) {
  const hasControlledError = error !== undefined
  const mergedLabelProps =
    controlId === undefined ? labelProps : { htmlFor: controlId, ...labelProps }

  return (
    <BaseField.Root
      render={rootRenderer}
      className={clsx(className, styles['root'])}
      {...(hasControlledError ? { invalid: !!error } : {})}
      {...rest}
    >
      <BaseField.Label
        render={<FieldLabel helperText={helperText} suffix={suffix} />}
        {...mergedLabelProps}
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
