import type {
  FormContextType,
  RegistryWidgetsType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils';
import CheckboxWidget from './widgets/checkbox-widget';
import RadioWidget from './widgets/radio-widget';
import RichTextWidget from './widgets/richtext-widget';
import SelectWidget from './widgets/select-widget';

export function generateWidgets<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(): RegistryWidgetsType<T, S, F> {
  return {
    SelectWidget,
    RadioWidget,
    CheckboxWidget,
    RichTextWidget,
  };
}

export default generateWidgets();
