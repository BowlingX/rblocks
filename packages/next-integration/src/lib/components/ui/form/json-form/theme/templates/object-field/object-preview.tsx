import { Field as BaseField } from '@base-ui/react/field';
import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils';
import { AlertTriangle } from '@untitledui/icons/AlertTriangle';
import type React from 'react';
import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useMemo,
} from 'react';
import Input from '@/lib/components/ui/form/input/input';
import type ObjectFieldTemplate from '@/lib/components/ui/form/json-form/theme/templates/object-field/object-field';
import Tooltip from '@/lib/components/ui/form/tooltip/tooltip';
import Popover from '@/lib/components/ui/popover/popover';
import styles from './styles.module.css';

type ObjectPreviewProps<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
> = Pick<
  ComponentProps<typeof ObjectFieldTemplate<T, S, F>>,
  'formData' | 'description' | 'required'
> & {
  hasErrors?: boolean;
  errorMessage?: string;
  children: ReactNode;
  title?: ReactNode;
};

/**
 * Stringifies object values for preview display
 */
function stringifyPreview(data: unknown): string {
  if (!data || typeof data !== 'object') {
    return '';
  }

  const entries = Object.entries(data);
  if (entries.length === 0) {
    return '';
  }

  return entries
    .map(([key, value]) => {
      if (value === null || value === undefined || value === '') {
        return null;
      }
      if (typeof value === 'object') {
        return `${key}: {...}`;
      }
      const strValue = String(value);
      return `${key}: ${strValue.length > 15 ? `${strValue.slice(0, 15)}…` : strValue}`;
    })
    .filter(Boolean)
    .join(', ');
}

export default function ObjectPreview({
  title,
  description,
  formData,
  hasErrors,
  errorMessage,
  children,
}: ObjectPreviewProps) {
  const preview = useMemo(() => stringifyPreview(formData), [formData]);

  const renderTrigger = useCallback(
    (triggerProps: React.ComponentPropsWithRef<'input'>) => (
      <Input
        {...triggerProps}
        readOnly
        value={preview || '(empty)'}
        className={styles.previewInput}
      />
    ),
    [preview],
  );

  return (
    <BaseField.Root className={styles.previewRoot}>
      <BaseField.Label
        className={styles.previewLabel}
        data-invalid={hasErrors || undefined}
      >
        {title}
      </BaseField.Label>
      <div className={styles.previewControlWrapper}>
        <Popover
          renderTrigger={renderTrigger}
          title={title}
          description={description}
        >
          {children}
        </Popover>
        {hasErrors && (
          <div className={styles.previewError}>
            <Tooltip
              triggerProps={{ tabIndex: -1, 'aria-label': 'Error message' }}
              trigger={<AlertTriangle className={styles.errorIcon} />}
            >
              {errorMessage || 'Contains invalid fields'}
            </Tooltip>
          </div>
        )}
      </div>
    </BaseField.Root>
  );
}
