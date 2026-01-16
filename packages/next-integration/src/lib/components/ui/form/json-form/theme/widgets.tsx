import {
  FormContextType,
  RegistryWidgetsType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils'
import SelectWidget from './widgets/select-widget'
import RadioWidget from './widgets/radio-widget'
import CheckboxWidget from './widgets/checkbox-widget'

export function generateWidgets<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(): RegistryWidgetsType<T, S, F> {
  return {
    SelectWidget,
    RadioWidget,
    CheckboxWidget,
  }
}

export default generateWidgets()
