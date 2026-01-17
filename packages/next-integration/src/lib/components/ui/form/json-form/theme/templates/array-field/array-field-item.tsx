import {
  type ArrayFieldItemTemplateProps,
  type FormContextType,
  getTemplate,
  getUiOptions,
  type RJSFSchema,
  type StrictRJSFSchema,
} from '@rjsf/utils';
import { SortableItem } from '@/lib/components/ui/form/json-form/theme/templates/array-field/sortable-item';

/** The `ArrayFieldItemTemplate` component is the template used to render an items of an array.
 *
 * @param props - The `ArrayFieldItemTemplateProps` props for the component
 */
export default function ArrayFieldItemTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: ArrayFieldItemTemplateProps<T, S, F>) {
  const { children, buttonsProps, itemKey, uiSchema, registry, disabled } =
    props;
  const uiOptions = getUiOptions<T, S, F>(uiSchema);
  const ArrayFieldItemButtonsTemplate = getTemplate<
    'ArrayFieldItemButtonsTemplate',
    T,
    S,
    F
  >('ArrayFieldItemButtonsTemplate', registry, uiOptions);

  return (
    <SortableItem
      id={itemKey}
      disabled={disabled}
      actions={<ArrayFieldItemButtonsTemplate {...buttonsProps} />}
    >
      {children}
    </SortableItem>
  );
}
