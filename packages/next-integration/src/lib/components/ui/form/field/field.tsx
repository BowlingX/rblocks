import { Field as BaseField } from '@base-ui/react/field'
import clsx from 'clsx'
import { Info, TriangleAlert } from 'lucide-react'
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useCallback,
  useState,
} from 'react'
import { Input } from '@/lib/components/ui/form/input/input'
import { Tooltip } from '@/lib/components/ui/tooltip'
import styles from './styles.module.css'

export interface Props extends Omit<BaseField.Root.Props, 'children'> {
  label: ReactNode
  helperText?: ReactNode
  render?: BaseField.Control.Props['render']
  controlProps?: Omit<BaseField.Control.Props, 'render'>
  /** The control you want to render */
  children?: ReactNode
  /** Explicit `htmlFor` for when the control's id is known externally (e.g. RJSF widgets) */
  htmlFor?: string
}

const FieldContext = createContext<{ focused: boolean }>({
  focused: false,
})

const FieldError = () => {
  const { focused } = use(FieldContext)
  const [opened, setOpened] = useState(false)
  return (
    <BaseField.Error className={styles.error}>
      <Tooltip
        open={opened || focused}
        onOpenChange={(open) => {
          setOpened(open)
        }}
        triggerProps={{ tabIndex: -1, 'aria-label': 'Error message' }}
        trigger={<TriangleAlert className={styles.errorIcon} />}
      >
        <BaseField.Validity>{(state) => state.error}</BaseField.Validity>
      </Tooltip>
    </BaseField.Error>
  )
}

// biome-ignore lint/complexity/noBannedTypes: required for assertion
type Renderer<T> = T extends Function ? T : never

type RootRenderFunction = Renderer<
  ComponentProps<typeof BaseField.Root>['render']
>

export function FieldLabel({
  children,
  helperText,
  className,
  ...props
}: ComponentProps<'label'> & { helperText?: ReactNode }) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: htmlFor is provided at runtime via BaseField.Label's render prop, or onClick is used for non-input controls
    <label {...props} className={clsx(styles.label, className)}>
      <span
        className={styles.labelText}
        title={typeof children === 'string' ? children : undefined}
      >
        {children}
      </span>
      {helperText && (
        <Tooltip
          triggerProps={{ 'aria-label': 'Helper text' }}
          portalProps={{ keepMounted: true }}
          trigger={<Info className={styles.helperIcon} />}
        >
          {helperText}
        </Tooltip>
      )}
    </label>
  )
}

export function Field({
  label,
  helperText,
  controlProps,
  render = Input,
  children,
  htmlFor,
  ...rest
}: Props) {
  const rootRenderer: RootRenderFunction = useCallback(
    ({ children, ...rest }) => {
      return (
        <FieldContext
          value={{
            focused: Object.hasOwn(rest, 'data-focused'),
          }}
        >
          <div {...rest}>{children}</div>
        </FieldContext>
      )
    },
    [],
  )

  return (
    <BaseField.Root render={rootRenderer} className={styles.root} {...rest}>
      {htmlFor ? (
        <FieldLabel htmlFor={htmlFor} helperText={helperText}>
          {label}
        </FieldLabel>
      ) : (
        <BaseField.Label render={<FieldLabel helperText={helperText} />}>
          {label}
        </BaseField.Label>
      )}
      <div className={styles.controlWrapper}>
        {children ? (
          children
        ) : (
          <BaseField.Control render={render} {...controlProps} />
        )}
        <FieldError />
      </div>
    </BaseField.Root>
  )
}
