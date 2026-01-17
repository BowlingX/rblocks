import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type {
  ArrayFieldItemTemplateType,
  ArrayFieldTemplateProps,
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils';
import { AlertTriangle } from '@untitledui/icons/AlertTriangle';
import { Plus } from '@untitledui/icons/Plus';
import { Trash01 } from '@untitledui/icons/Trash01';
import { useCallback, useMemo } from 'react';
import { Collapsible } from '@/lib/components/ui/collapsible';
import Tooltip from '@/lib/components/ui/form/tooltip/tooltip';
import { IconButton } from '@/lib/components/ui/icon-button';
import { getFirstError, hasErrors } from '../object-field/utils';
import { SortableItem } from './sortable-item';
import styles from './styles.module.css';

const tooltipTriggerProps = { render: <span /> };

export default function ArrayFieldTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: ArrayFieldTemplateProps<T, S, F>) {
  const {
    canAdd,
    disabled,
    items,
    onAddClick,
    readonly,
    title,
    schema,
    errorSchema,
    rawErrors,
  } = props;

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Create stable IDs for sortable context
  const itemIds = useMemo(() => items.map((item) => item.key), [items]);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;

      if (over && active.id !== over.id) {
        const oldIndex = items.findIndex((item) => item.key === active.id);
        const newIndex = items.findIndex((item) => item.key === over.id);

        if (oldIndex !== -1 && newIndex !== -1) {
          items[oldIndex].buttonsProps.onReorderClick(oldIndex, newIndex)();
        }
      }
    },
    [items],
  );

  const isDisabled = disabled || readonly;
  const description = schema.description;

  // Check for errors from both rawErrors and errorSchema
  const hasRawErrors = rawErrors && rawErrors.length > 0;
  const hasSchemaErrors = hasErrors(errorSchema);
  const arrayHasErrors = hasRawErrors || hasSchemaErrors;
  const errorMessage = hasRawErrors ? rawErrors[0] : getFirstError(errorSchema);

  const suffix = (
    <div className={styles.suffix}>
      {arrayHasErrors && errorMessage && (
        <Tooltip
          triggerProps={tooltipTriggerProps}
          trigger={<AlertTriangle className={styles.errorIcon} />}
        >
          {errorMessage}
        </Tooltip>
      )}
      {canAdd && !isDisabled && (
        <IconButton
          size="sm"
          variant="ghost"
          onClick={onAddClick}
          aria-label={`Add ${title || 'item'}`}
        >
          <Plus />
        </IconButton>
      )}
    </div>
  );

  return (
    <Collapsible
      title={title || 'Items'}
      defaultOpen
      suffix={suffix}
      className={styles.root}
    >
      {description && <p className={styles.description}>{description}</p>}

      {items.length === 0 ? (
        <div className={styles.emptyState}>No items</div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={itemIds}
            strategy={verticalListSortingStrategy}
          >
            <div className={styles.items}>
              {items.map((item: ArrayFieldItemTemplateType<T, S, F>) => (
                <ArrayFieldItem
                  key={item.key}
                  item={item}
                  disabled={isDisabled}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </Collapsible>
  );
}

interface ArrayFieldItemProps<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
> {
  item: ArrayFieldItemTemplateType<T, S, F>;
  disabled?: boolean;
}

function ArrayFieldItem<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ item, disabled }: ArrayFieldItemProps<T, S, F>) {
  const { children, buttonsProps, key } = item;
  const { hasRemove, onDropIndexClick, index } = buttonsProps;

  return (
    <SortableItem
      id={key}
      disabled={disabled}
      actions={
        hasRemove && !disabled ? (
          <IconButton
            size="sm"
            variant="ghost"
            onClick={onDropIndexClick(index)}
            aria-label="Remove item"
          >
            <Trash01 />
          </IconButton>
        ) : undefined
      }
    >
      {children}
    </SortableItem>
  );
}
