import type { ObjectFieldTemplatePropertyType } from '@rjsf/utils';
import { memo } from 'react';
import styles from './styles.module.css';

interface PropertyFieldsProps {
  properties: ObjectFieldTemplatePropertyType[];
}

/**
 * Memoized component for rendering a list of property fields.
 * This helps prevent unnecessary re-renders when parent state changes.
 */
function PropertyFieldsComponent({ properties }: PropertyFieldsProps) {
  return (
    <div className={styles.fields}>
      {properties.map((prop, index) => (
        <div
          key={`${prop.name}-${index}`}
          className={prop.hidden ? styles.hidden : styles.field}
        >
          {prop.content}
        </div>
      ))}
    </div>
  );
}

export const PropertyFields = memo(PropertyFieldsComponent);
