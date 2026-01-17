import {
  type FormContextType,
  type IconButtonProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  TranslatableString,
} from '@rjsf/utils';
import { Copy01 } from '@untitledui/icons/Copy01';
import { Plus } from '@untitledui/icons/Plus';
import { Trash01 } from '@untitledui/icons/Trash01';
import { X } from '@untitledui/icons/X';
import { IconButton } from '@/lib/components/ui/icon-button';

export function AddButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ uiSchema, registry, className, ...props }: IconButtonProps<T, S, F>) {
  const { translateString } = registry;

  return (
    <IconButton
      size="sm"
      variant="ghost"
      aria-label={translateString(TranslatableString.AddItemButton)}
      {...props}
    >
      <Plus />
    </IconButton>
  );
}

export function RemoveButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ uiSchema, registry, className, ...props }: IconButtonProps<T, S, F>) {
  const { translateString } = registry;

  return (
    <IconButton
      size="sm"
      variant="ghost"
      aria-label={translateString(TranslatableString.RemoveButton)}
      {...props}
    >
      <Trash01 />
    </IconButton>
  );
}

export function CopyButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ uiSchema, registry, className, ...props }: IconButtonProps<T, S, F>) {
  const { translateString } = registry;

  return (
    <IconButton
      size="sm"
      variant="ghost"
      aria-label={translateString(TranslatableString.CopyButton)}
      {...props}
    >
      <Copy01 />
    </IconButton>
  );
}

export function ClearButton<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ uiSchema, registry, className, ...props }: IconButtonProps<T, S, F>) {
  const { translateString } = registry;

  return (
    <IconButton
      size="sm"
      variant="ghost"
      aria-label={translateString(TranslatableString.ClearButton)}
      {...props}
    >
      <X />
    </IconButton>
  );
}
