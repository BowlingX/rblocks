import React, {
  ComponentProps,
  createContext,
  ReactNode,
  use,
  useCallback,
  useState,
} from 'react'
import { Field as BaseField } from '@base-ui-components/react/field'
import ExclamationTriangleIcon from '@heroicons/react/24/solid/ExclamationTriangleIcon'
import InformationCircleIcon from '@heroicons/react/24/solid/InformationCircleIcon'
import Tooltip from '@/lib/components/ui/form/tooltip/tooltip'
import Input from '@/lib/components/ui/form/input/input'

interface Props extends Omit<BaseField.Root.Props, 'children'> {
  label: ReactNode
  helperText?: ReactNode
  render?: BaseField.Control.Props['render']
  controlProps?: Omit<BaseField.Control.Props, 'render'>
  /** The control you want to render */
  children?: ReactNode
}

const FieldContext = createContext<{ focused: boolean }>({
  focused: false,
})

const FieldError = () => {
  const { focused } = use(FieldContext)
  const [opened, setOpened] = useState(false)
  return (
    <BaseField.Error className="absolute top-1/2 right-2 flex -translate-y-1/2 align-middle">
      <Tooltip
        open={opened || focused}
        onOpenChange={(open) => {
          setOpened(open)
        }}
        triggerProps={{ tabIndex: -1 }}
        trigger={
          <ExclamationTriangleIcon className="size-5 cursor-help text-red-500 dark:text-red-300" />
        }
      >
        <BaseField.Validity>{(state) => state.error}</BaseField.Validity>
      </Tooltip>
    </BaseField.Error>
  )
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
type Renderer<T> = T extends Function ? T : never

type RootRenderFunction = Renderer<
  ComponentProps<typeof BaseField.Root>['render']
>

export default function Field({
  label,
  helperText,
  controlProps,
  render = Input,
  children,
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
    <BaseField.Root
      render={rootRenderer}
      className="grid w-full grid-cols-[minmax(100px,.8fr)_2fr] gap-1"
      {...rest}
    >
      <BaseField.Label className="flex items-center gap-1 text-xs font-medium text-gray-900 data-[invalid]:text-red-500 dark:text-neutral-300 dark:data-[invalid]:text-red-300">
        {label}
        {helperText && (
          <Tooltip
            portalProps={{ keepMounted: true }}
            trigger={
              <InformationCircleIcon className="size-5 cursor-help text-gray-500 dark:text-neutral-400" />
            }
          >
            {helperText}
          </Tooltip>
        )}
      </BaseField.Label>
      <div className="relative">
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
