import type {
  FormContextType,
  RegistryFieldsType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils';
import { RichTextField } from './fields/richtext-field';

export function generateFields<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(): RegistryFieldsType<T, S, F> {
  return {
    RichTextField,
  };
}

export const fields = generateFields();
