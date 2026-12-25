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
import { Check, Info, TriangleAlert } from 'lucide-react'
import { type MessageDescriptor, useIntl } from 'react-intl'

import { fieldLabel, fieldLabelText } from '#ui/form/field-label.js'
import { fieldControlWrapper, fieldGrid } from '#ui/form/field-layout.js'
import { Input } from '#ui/form/input'
import { Tooltip } from '#ui/tooltip'
import { VisuallyHidden } from '#ui/visually-hidden'

import { messages } from './field.lang.js'
import styles from './styles.module.css'

export interface FieldInfo {
  message: string
  /** `success` shows a check mark, `error` reads as the field's own error; without one the message is a plain notice. */
  status?: 'success' | 'error'
}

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
  /** Where the label is placed relative to the control; `hidden` keeps it for assistive technology only */
  labelPosition?: 'side' | 'top' | 'hidden'
  /** Aligns label and error icon with the first line, e.g. for a textarea */
  multiline?: boolean
  suffix?: ReactNode
  /** Mark at the control's end whose tooltip opens with the focus, e.g. the address a slug makes. An `error` takes its place. */
  info?: FieldInfo
  children?: ReactNode
}

const FieldContext = createContext<{ focused: boolean }>({
  focused: false,
})

function useMarkTriggerProps(label: MessageDescriptor) {
  const intl = useIntl()
  return useMemo(
    () => ({ tabIndex: -1, 'aria-label': intl.formatMessage(label) }) as const,
    [intl, label],
  )
}

// Keep mounted so screen readers can find error messages.
const portalProps = { keepMounted: true } as const

interface FieldErrorTooltipProps {
  id: string | undefined
  opened: boolean
  focused: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}

function FieldErrorTooltip({
  id,
  opened,
  focused,
  onOpenChange,
  children,
}: FieldErrorTooltipProps) {
  const triggerProps = useMarkTriggerProps(messages.errorMessage)
  const popupProps = useMemo(() => ({ id }), [id])
  return (
    <Tooltip
      open={opened || focused}
      onOpenChange={onOpenChange}
      triggerProps={triggerProps}
      popupProps={popupProps}
      portalProps={portalProps}
      trigger={<TriangleAlert className={styles['errorIcon']} />}
    >
      {children}
    </Tooltip>
  )
}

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
          <FieldErrorTooltip
            id={id}
            opened={opened}
            focused={focused}
            onOpenChange={handleOpenChange}
          >
            {children}
          </FieldErrorTooltip>
        </div>
      )
    },
    [opened, focused, handleOpenChange],
  )
  return <BaseField.Error className={styles['mark']} render={renderError} />
}

const MARKS = {
  error: {
    label: messages.errorMessage,
    icon: <TriangleAlert className={styles['errorIcon']} />,
  },
  success: {
    label: messages.notice,
    icon: <Check className={styles['successIcon']} />,
  },
  notice: {
    label: messages.notice,
    icon: <Info className={styles['helperIcon']} />,
  },
}

const DESCRIPTION_ELEMENT = <bdi />

/** What a field says about its value, as a mark at the control's end. */
function FieldMark({ message, status }: FieldInfo) {
  const { label, icon } = MARKS[status ?? 'notice']
  const triggerProps = useMarkTriggerProps(label)
  const { focused } = use(FieldContext)
  const [opened, setOpened] = useState(false)
  const handleOpenChange = useCallback((open: boolean) => {
    setOpened(open)
  }, [])
  return (
    <div className={styles['mark']}>
      <Tooltip
        open={opened || focused}
        onOpenChange={handleOpenChange}
        triggerProps={triggerProps}
        portalProps={portalProps}
        trigger={icon}
      >
        <BaseField.Description
          render={DESCRIPTION_ELEMENT}
          aria-live={status === 'error' ? 'polite' : 'off'}
        >
          {message}
        </BaseField.Description>
      </Tooltip>
    </div>
  )
}

type RootRenderFunction = ComponentRenderFn<
  HTMLProps<HTMLDivElement>,
  BaseField.Root.State
>

const fieldPortalProps = { keepMounted: true } as const

export function FieldLabel({
  children,
  helperText,
  suffix,
  className,
  ...props
}: ComponentProps<'label'> & { helperText?: ReactNode; suffix?: ReactNode }) {
  const intl = useIntl()
  const fieldTriggerProps = useMemo(
    () => ({ 'aria-label': intl.formatMessage(messages.helperText) }) as const,
    [intl],
  )
  return (
    <label {...props} className={fieldLabel({ class: className })}>
      <span
        className={fieldLabelText()}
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

const DEFAULT_FIELD_RENDER = <Input type="text" />

/** Keeps a label for assistive technology only when `hidden`. */
export const FieldLabelSlot = ({
  hidden,
  children,
}: {
  hidden: boolean
  children: ReactNode
}) => (hidden ? <VisuallyHidden>{children}</VisuallyHidden> : children)

export function Field({
  label,
  helperText,
  controlProps,
  className,
  labelProps,
  controlId,
  render = DEFAULT_FIELD_RENDER,
  children,
  error: ownError,
  labelPosition = 'side',
  multiline = false,
  suffix,
  info,
  ...rest
}: Props) {
  const error = ownError || info?.status !== 'error' ? ownError : info.message
  const hasControlledError = error !== undefined
  const mark = error ? ({ message: error, status: 'error' } as const) : info
  const mergedLabelProps =
    controlId === undefined ? labelProps : { htmlFor: controlId, ...labelProps }

  return (
    <BaseField.Root
      render={rootRenderer}
      className={fieldGrid({ labelPosition, multiline, class: className })}
      {...(hasControlledError ? { invalid: !!error } : {})}
      {...rest}
    >
      <FieldLabelSlot hidden={labelPosition === 'hidden'}>
        <BaseField.Label
          render={<FieldLabel helperText={helperText} suffix={suffix} />}
          {...mergedLabelProps}
        >
          {label}
        </BaseField.Label>
      </FieldLabelSlot>
      <div
        className={fieldControlWrapper({
          class: [
            styles['controlWrapper'],
            multiline && styles['multilineControl'],
            mark && styles['marked'],
          ],
        })}
      >
        {children ? (
          children
        ) : (
          <BaseField.Control render={render} {...controlProps} />
        )}
        {mark && <FieldMark {...mark} />}
        {!hasControlledError && <FieldError />}
      </div>
    </BaseField.Root>
  )
}
