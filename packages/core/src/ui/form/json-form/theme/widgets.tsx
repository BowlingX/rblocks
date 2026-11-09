import type {
  FormContextType,
  RJSFSchema,
  RegistryWidgetsType,
  StrictRJSFSchema,
} from '@rjsf/utils'

import { CheckboxWidget } from './widgets/checkbox-widget.js'
import { ColorWidget } from './widgets/color-widget.js'
import { ComboboxWidget } from './widgets/combobox-widget.js'
import { CustomControlWidget } from './widgets/custom-control-widget.js'
import { DateWidget, DatetimeWidget } from './widgets/datetime-widget.js'
import { LookupWidget } from './widgets/lookup-widget.js'
import { RadioWidget } from './widgets/radio-widget.js'
import { SelectWidget } from './widgets/select-widget.js'
import { SliderWidget } from './widgets/slider-widget.js'
import { TextareaWidget } from './widgets/textarea-widget.js'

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
    DatetimeWidget,
    DateWidget,
    LookupWidget,
    SliderWidget,
    TextareaWidget,
  }
}

export const widgets = generateWidgets()
