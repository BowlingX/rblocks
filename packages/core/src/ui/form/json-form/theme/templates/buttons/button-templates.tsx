import type { ReactNode } from 'react'

import {
  type IconButtonProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  TranslatableString,
} from '@rjsf/utils'
import { Copy, Plus, Trash2, X } from 'lucide-react'

import { useArrayRemovalLocked } from '#ui/form/json-form/theme/templates/array-field/removal-lock-context.js'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { IconButton } from '#ui/icon-button'

function iconButton<T, S extends StrictRJSFSchema, F extends FormContextType>(
  { uiSchema: _uiSchema, registry, ...props }: IconButtonProps<T, S, F>,
  label: keyof typeof TranslatableString,
  variant: 'ghost' | 'muted',
  icon: ReactNode,
) {
  return (
    <IconButton
      size="sm"
      variant={variant}
      aria-label={registry.translateString(TranslatableString[label])}
      {...props}
    >
      {icon}
    </IconButton>
  )
}

export function AddButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: IconButtonProps<T, S, F>) {
  return iconButton(props, 'AddItemButton', 'ghost', <Plus />)
}

export function RemoveButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: IconButtonProps<T, S, F>) {
  const removalLocked = useArrayRemovalLocked()
  const disabled = props.disabled || removalLocked
  return iconButton({ ...props, disabled }, 'RemoveButton', 'muted', <Trash2 />)
}

export function CopyButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: IconButtonProps<T, S, F>) {
  return iconButton(props, 'CopyButton', 'muted', <Copy />)
}

export function ClearButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: IconButtonProps<T, S, F>) {
  return iconButton(props, 'ClearButton', 'ghost', <X />)
}
