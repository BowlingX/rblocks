import type { RJSFSchema } from '@rjsf/utils';
import { memo, type ReactNode, useCallback, useEffect, useState } from 'react';
import { Collapsible } from '@/lib/components/ui/collapsible';
import { useFormNavigationOptional } from '../../form-navigation-context';

interface CollapsibleObjectProps {
  /** The property name */
  name: string;
  /** The schema for this property */
  propSchema: RJSFSchema;
  /** The field ID prefix for this collapsible's contents */
  fieldId: string;
  children: ReactNode;
}

/**
 * Memoized component for rendering an object property inside a collapsible.
 * Registers with FormNavigationContext to support navigating to fields.
 */
function CollapsibleObjectComponent({
  name,
  propSchema,
  fieldId,
  children,
}: CollapsibleObjectProps) {
  const navigation = useFormNavigationOptional();
  const [isOpen, setIsOpen] = useState(true);

  const propTitle =
    typeof propSchema === 'object' && propSchema.title
      ? propSchema.title
      : name;

  const expand = useCallback(() => {
    setIsOpen(true);
  }, []);

  const isExpanded = useCallback(() => isOpen, [isOpen]);

  // Register this collapsible with the navigation context
  useEffect(() => {
    if (!navigation) return;

    console.log('registering collapsible container', fieldId);

    return navigation.registerContainer(fieldId, {
      expand,
      isExpanded,
    });
  }, [navigation, fieldId, expand, isExpanded]);

  return (
    <Collapsible title={propTitle} open={isOpen} onOpenChange={setIsOpen}>
      {children}
    </Collapsible>
  );
}

export const CollapsibleObject = memo(CollapsibleObjectComponent);
