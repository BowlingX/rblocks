import { Field as BaseField } from '@base-ui/react/field';
import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils';
import type React from 'react';
import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Input } from '@/lib/components/ui/form/input/input';
import type { ObjectFieldTemplate } from '@/lib/components/ui/form/json-form/theme/templates/object-field/object-field';
import { Popover } from '@/lib/components/ui/popover';
import { useFormNavigationOptional } from '../../form-navigation-context';
import { FormPopover, useInsideFormPopover } from './form-popover';
import styles from './styles.module.css';

type ObjectPreviewProps<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
> = Pick<
  ComponentProps<typeof ObjectFieldTemplate<T, S, F>>,
  'formData' | 'description' | 'required'
> & {
  /** The field ID for this popover's contents */
  fieldId: string;
  children: ReactNode;
  title?: ReactNode;
  /** Custom preview string or function to generate preview from formData */
  preview?: string | ((data: unknown) => string);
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

const triggerProps = { nativeButton: false };

export function ObjectPreview({
  title,
  description,
  formData,
  fieldId,
  children,
  preview: customPreview,
}: ObjectPreviewProps) {
  const insideFormPopover = useInsideFormPopover();

  const preview = useMemo(() => {
    if (typeof customPreview === 'string') {
      return customPreview;
    }
    if (typeof customPreview === 'function') {
      return customPreview(formData);
    }
    return stringifyPreview(formData);
  }, [formData, customPreview]);

  const previewInput = (
    <Input
      readOnly
      tabIndex={-1}
      value={preview || '(empty)'}
      className={styles.previewInput}
    />
  );

  // First-level popovers use FormPopover (positioned to the left of the form)
  // Nested popovers (inside the form popover) use the standard Popover
  const popoverContent = insideFormPopover ? (
    <NestedPopover
      title={title}
      description={description}
      fieldId={fieldId}
      preview={preview}
    >
      {children}
    </NestedPopover>
  ) : (
    <FormPopover.Trigger
      fieldId={fieldId}
      payload={{ content: children, title, description }}
    >
      {previewInput}
    </FormPopover.Trigger>
  );

  return (
    <BaseField.Root className={styles.previewRoot}>
      <BaseField.Label className={styles.previewLabel}>
        <span
          className={styles.labelText}
          title={typeof title === 'string' ? title : undefined}
        >
          {title}
        </span>
      </BaseField.Label>
      <div className={styles.previewControlWrapper}>{popoverContent}</div>
    </BaseField.Root>
  );
}

// ---------------------------------------------------------------------------
// NestedPopover – used for depth 3+ objects inside the form popover
// ---------------------------------------------------------------------------

function NestedPopover({
  title,
  description,
  fieldId,
  preview,
  children,
}: {
  title?: ReactNode;
  description?: ReactNode;
  fieldId: string;
  preview: string;
  children: ReactNode;
}) {
  const navigation = useFormNavigationOptional();
  const [isOpen, setIsOpen] = useState(false);

  const expand = useCallback(() => {
    setIsOpen(true);
  }, []);

  const isExpanded = useCallback(() => {
    return isOpen;
  }, [isOpen]);

  // Register this popover with the navigation context
  useEffect(() => {
    if (!navigation) {
      return;
    }

    return navigation.registerContainer(fieldId, {
      expand,
      isExpanded,
    });
  }, [navigation, fieldId, expand, isExpanded]);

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
    <Popover
      open={isOpen}
      onOpenChange={setIsOpen}
      triggerProps={triggerProps}
      renderTrigger={renderTrigger}
      title={title}
      description={description}
    >
      {children}
    </Popover>
  );
}
