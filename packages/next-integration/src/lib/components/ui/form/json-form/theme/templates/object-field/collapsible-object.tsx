import type { ErrorSchema, RJSFSchema } from '@rjsf/utils';
import { AlertTriangle } from '@untitledui/icons/AlertTriangle';
import { memo, type ReactNode } from 'react';
import { Collapsible } from '@/lib/components/ui/collapsible';
import Tooltip from '@/lib/components/ui/form/tooltip/tooltip';
import styles from './styles.module.css';
import { getFirstError, hasErrors } from './utils';

const tooltipTriggerProps = { render: <span /> };

interface CollapsibleObjectProps {
  name: string;
  propSchema: RJSFSchema;
  errorSchema: ErrorSchema<unknown> | undefined;
  children: ReactNode;
}

/**
 * Memoized component for rendering an object property inside a collapsible.
 */
function CollapsibleObjectComponent({
  name,
  propSchema,
  errorSchema,
  children,
}: CollapsibleObjectProps) {
  const propTitle =
    typeof propSchema === 'object' && propSchema.title
      ? propSchema.title
      : name;
  const propHasErrors = hasErrors(errorSchema);
  const errorMessage = getFirstError(errorSchema);

  return (
    <Collapsible
      title={propTitle}
      defaultOpen
      suffix={
        propHasErrors && errorMessage ? (
          <Tooltip
            triggerProps={tooltipTriggerProps}
            trigger={<AlertTriangle className={styles.errorIcon} />}
          >
            {errorMessage}
          </Tooltip>
        ) : undefined
      }
    >
      {children}
    </Collapsible>
  );
}

export const CollapsibleObject = memo(CollapsibleObjectComponent);
