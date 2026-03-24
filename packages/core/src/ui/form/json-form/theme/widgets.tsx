import type {
  FormContextType,
  RegistryWidgetsType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils'
import { CheckboxWidget } from './widgets/checkbox-widget'
import { ColorWidget } from './widgets/color-widget'
import { ComboboxWidget } from './widgets/combobox-widget'
import { CustomControlWidget } from './widgets/custom-control-widget'
import { RadioWidget } from './widgets/radio-widget'
import { SelectWidget } from './widgets/select-widget'

export function generateWidgets<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(): RegistryWidgetsType<T, S, F> {
  return {
    SelectWidget,
    RadioWidget,
    CheckboxWidget,
    ColorWidget,
    ComboboxWidget,
    CustomControlWidget,
  }
}

export const widgets = generateWidgets()
