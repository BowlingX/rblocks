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

export function AddButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ uiSchema: _uiSchema, registry, ...props }: IconButtonProps<T, S, F>) {
  const { translateString } = registry

  return (
    <IconButton
      size="sm"
      variant="ghost"
      aria-label={translateString(TranslatableString.AddItemButton)}
      {...props}
    >
      <Plus />
    </IconButton>
  )
}

export function RemoveButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ uiSchema: _uiSchema, registry, ...props }: IconButtonProps<T, S, F>) {
  const { translateString } = registry
  const removalLocked = useArrayRemovalLocked()

  return (
    <IconButton
      size="sm"
      variant="muted"
      aria-label={translateString(TranslatableString.RemoveButton)}
      {...props}
      disabled={props.disabled || removalLocked}
    >
      <Trash2 />
    </IconButton>
  )
}

export function CopyButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ uiSchema: _uiSchema, registry, ...props }: IconButtonProps<T, S, F>) {
  const { translateString } = registry

  return (
    <IconButton
      size="sm"
      variant="muted"
      aria-label={translateString(TranslatableString.CopyButton)}
      {...props}
    >
      <Copy />
    </IconButton>
  )
}

export function ClearButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ uiSchema: _uiSchema, registry, ...props }: IconButtonProps<T, S, F>) {
  const { translateString } = registry

  return (
    <IconButton
      size="sm"
      variant="ghost"
      aria-label={translateString(TranslatableString.ClearButton)}
      {...props}
    >
      <X />
    </IconButton>
  )
}
