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
import {
  type ArrayFieldTemplateProps,
  buttonId,
  type FormContextType,
  getTemplate,
  getUiOptions,
  type RJSFSchema,
  type StrictRJSFSchema,
} from '@rjsf/utils';
import {
  type MouseEvent,
  type ReactElement,
  useCallback,
  useMemo,
} from 'react';
import { Collapsible } from '@/lib/components/ui/collapsible';
import styles from './styles.module.css';

interface InternalArrayFieldProps {
  handleReorderItems: (
    event: MouseEvent<HTMLButtonElement> | null,
    index: number,
    newIndex: number,
  ) => void;
}

export default function ArrayFieldTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: ArrayFieldTemplateProps<T, S, F>) {
  const {
    canAdd,
    disabled,
    items,
    registry,
    fieldPathId,
    uiSchema,
    required,
    onAddClick,
    optionalDataControl,
    readonly,
    title,
    schema,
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
  const showOptionalDataControlInTitle = !readonly && !disabled;

  const uiOptions = getUiOptions<T, S, F>(uiSchema);
  const ArrayFieldDescriptionTemplate = getTemplate<
    'ArrayFieldDescriptionTemplate',
    T,
    S,
    F
  >('ArrayFieldDescriptionTemplate', registry, uiOptions);
  const ArrayFieldTitleTemplate = getTemplate<
    'ArrayFieldTitleTemplate',
    T,
    S,
    F
  >('ArrayFieldTitleTemplate', registry, uiOptions);

  // Create stable IDs for sortable context
  const itemIds = useMemo(() => items.map((item) => item.key || ''), [items]);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;

      if (over && active.id !== over.id) {
        const oldIndex = items.findIndex((item) => item.key === active.id);
        const newIndex = items.findIndex((item) => item.key === over.id);

        if (oldIndex !== -1 && newIndex !== -1) {
          (
            items[oldIndex] as ReactElement<InternalArrayFieldProps>
          ).props.handleReorderItems(null, oldIndex, newIndex);
        }
      }
    },
    [items],
  );

  // Button templates are not overridden in the uiSchema
  const {
    ButtonTemplates: { AddButton },
  } = registry.templates;

  // Handle add click - prevent event from bubbling to collapsible trigger
  const handleAddClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onAddClick(e);
    },
    [onAddClick],
  );

  const suffix = canAdd && (
    <div className={styles.suffix}>
      <AddButton
        id={buttonId(fieldPathId, 'add')}
        onClick={handleAddClick}
        disabled={disabled || readonly}
        uiSchema={uiSchema}
        registry={registry}
      />
    </div>
  );
  return (
    <Collapsible
      title={
        <ArrayFieldTitleTemplate
          fieldPathId={fieldPathId}
          title={uiOptions.title || title}
          schema={schema}
          uiSchema={uiSchema}
          required={required}
          registry={registry}
          optionalDataControl={
            showOptionalDataControlInTitle ? optionalDataControl : undefined
          }
        />
      }
      defaultOpen
      suffix={suffix}
      className={styles.root}
    >
      <ArrayFieldDescriptionTemplate
        fieldPathId={fieldPathId}
        description={uiOptions.description || schema.description}
        schema={schema}
        uiSchema={uiSchema}
        registry={registry}
      />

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
            <div className={styles.items}>{items}</div>
          </SortableContext>
        </DndContext>
      )}
    </Collapsible>
  );
}
