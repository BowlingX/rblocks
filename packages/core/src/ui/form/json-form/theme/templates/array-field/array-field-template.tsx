import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import {
  type ArrayFieldTemplateProps,
  buttonId,
  descriptionId,
  type ErrorSchema,
  type FieldPathList,
  getTemplate,
  getUiOptions,
  type RJSFSchema,
  type StrictRJSFSchema,
} from '@rjsf/utils'
import {
  type MouseEvent,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { Collapsible } from '#ui/collapsible'
import { useFormNavigationOptional } from '#ui/form/json-form/theme/form-navigation-context.jsx'
import { useYjsFormContext } from '#ui/form/json-form/theme/yjs-form-context.jsx'
import { ObjectPreview } from '#ui/form/json-form/theme/templates/object-field/object-preview.jsx'
import { getDepth } from '#ui/form/json-form/theme/templates/object-field/utils.js'
import styles from './styles.module.css'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

function arrayPreview(data: unknown) {
  const arr = Array.isArray(data) ? data : []
  const count = arr.length
  if (count === 0) return '(empty)'
  return `${count} item${count === 1 ? '' : 's'}`
}

const POINTER_SENSOR_OPTIONS = {
  activationConstraint: { distance: 8 },
}

interface InternalArrayFieldProps {
  handleReorderItems: (
    event: MouseEvent<HTMLButtonElement> | null,
    index: number,
    newIndex: number,
  ) => void
  onChange: (
    formData: unknown[],
    path?: FieldPathList,
    errorSchema?: ErrorSchema<unknown[]>,
  ) => void
}

export function ArrayFieldTemplate<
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
    formData,
  } = props

  const navigation = useFormNavigationOptional()
  const yjsContext = useYjsFormContext()
  const [isOpen, setIsOpen] = useState(true)

  const sensors = useSensors(
    useSensor(PointerSensor, POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )
  const showOptionalDataControlInTitle = !readonly && !disabled

  // Get the field ID and depth for this array
  const fieldId = fieldPathId.$id
  const depth = getDepth(fieldId)

  // Derive field path for reorder operations (e.g., "root_items" → "items")
  const fieldPath = useMemo(
    () => fieldId.replace(/^root_?/, '').replace(/_/g, '.'),
    [fieldId],
  )

  const expand = useCallback(() => {
    setIsOpen(true)
  }, [])

  const isExpanded = useCallback(() => isOpen, [isOpen])

  // Register this collapsible with the navigation context
  useEffect(() => {
    // in case `depth >= 2` is true, skip registration, as it's registered on the ObjectField
    if (!navigation || depth >= 2) {
      return
    }

    return navigation.registerContainer(fieldId, {
      expand,
      isExpanded,
    })
  }, [navigation, fieldId, expand, isExpanded, depth])

  const uiOptions = getUiOptions<T, S, F>(uiSchema)
  const ArrayFieldDescriptionTemplate = getTemplate<
    'ArrayFieldDescriptionTemplate',
    T,
    S,
    F
  >('ArrayFieldDescriptionTemplate', registry, uiOptions)
  const ArrayFieldTitleTemplate = getTemplate<
    'ArrayFieldTitleTemplate',
    T,
    S,
    F
  >('ArrayFieldTitleTemplate', registry, uiOptions)
  const DescriptionFieldTemplate = getTemplate<
    'DescriptionFieldTemplate',
    T,
    S,
    F
  >('DescriptionFieldTemplate', registry, uiOptions)

  // Create stable IDs for sortable context
  const itemIds = useMemo(() => items.map((item) => item.key || ''), [items])

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event

      if (over && active.id !== over.id) {
        const oldIndex = items.findIndex((item) => item.key === active.id)
        const newIndex = items.findIndex((item) => item.key === over.id)

        if (oldIndex !== -1 && newIndex !== -1) {
          const itemProps = (
            items[oldIndex] as ReactElement<InternalArrayFieldProps>
          ).props

          // Hydrate formData: replace RICH_TEXT_PLACEHOLDER with actual content
          const hydratedData = yjsContext?.hydrateFormData(
            formData,
            fieldPath,
          ) as unknown[] | undefined

          // Reorder the hydrated data ourselves
          let reorderedHydratedData: unknown[] | undefined
          if (hydratedData) {
            reorderedHydratedData = [...hydratedData]
            const [moved] = reorderedHydratedData.splice(oldIndex, 1)
            reorderedHydratedData.splice(newIndex, 0, moved)
          }

          // Let RJSF handle reorder (syncs internal keyed state, calls onChange with placeholders)
          itemProps.handleReorderItems(null, oldIndex, newIndex)

          // Override with our hydrated+reordered data
          if (reorderedHydratedData) {
            itemProps.onChange(reorderedHydratedData, fieldPathId.path)
          }
        }
      }
    },
    [items, yjsContext, fieldPath, fieldPathId.path, formData],
  )

  // Wrap onAddClick to hydrate existing fragments before adding new item
  const handleAddClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      // Get the item schema for creating new items
      const itemSchema = Array.isArray(schema.items)
        ? schema.additionalItems || {}
        : schema.items || {}

      // Get default value
      const { schemaUtils } = registry
      const newItemDefault = schemaUtils.getDefaultFormState(
        itemSchema as S,
      ) as T

      // Hydrate existing items to persist fragment content
      const hydratedData = (yjsContext?.hydrateFormData(formData, fieldPath) ??
        formData ??
        []) as T[]

      if (items.length > 0) {
        // Get onChange from the first item's props
        const itemProps = (items[0] as ReactElement<InternalArrayFieldProps>)
          .props
        itemProps.onChange(
          [...hydratedData, newItemDefault] as unknown[],
          fieldPathId.path,
        )
      } else {
        // No items yet - call onAddClick as fallback
        onAddClick(event)
      }
    },
    [
      yjsContext,
      formData,
      fieldPath,
      items,
      fieldPathId.path,
      schema,
      registry,
      onAddClick,
    ],
  )

  // Button templates are not overridden in the uiSchema
  const {
    ButtonTemplates: { AddButton },
  } = registry.templates

  // Array items (list with drag-and-drop, no add button)
  const arrayItems = (
    <>
      {items.length === 0 ? (
        <div className={styles['emptyState']}>No items</div>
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
            <div className={styles['items']}>{items}</div>
          </SortableContext>
        </DndContext>
      )}
    </>
  )

  // Array content with add button (for popover mode)
  const arrayContentWithAddButton = (
    <>
      {arrayItems}
      {canAdd && (
        <AddButton
          id={buttonId(fieldPathId, 'add')}
          onClick={handleAddClick}
          disabled={disabled || readonly}
          uiSchema={uiSchema}
          registry={registry}
        />
      )}
    </>
  )

  // At depth 2+, render as popover preview to avoid nested collapsibles
  if (depth >= 2) {
    const description = uiOptions.description || schema.description
    return (
      <ObjectPreview
        title={uiOptions.title || title}
        description={
          description ? (
            <DescriptionFieldTemplate
              id={descriptionId(fieldPathId)}
              description={description}
              schema={schema}
              uiSchema={uiSchema}
              registry={registry}
            />
          ) : undefined
        }
        formData={formData}
        fieldId={fieldId}
        preview={arrayPreview}
      >
        <div className={styles['popoverContent']}>
          {arrayContentWithAddButton}
        </div>
      </ObjectPreview>
    )
  }

  // At depth 0-1, render as collapsible
  const suffix = canAdd && (
    <div className={styles['suffix']}>
      <AddButton
        id={buttonId(fieldPathId, 'add')}
        onClick={handleAddClick}
        disabled={disabled || readonly}
        uiSchema={uiSchema}
        registry={registry}
      />
    </div>
  )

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
      open={isOpen}
      onOpenChange={setIsOpen}
      suffix={suffix}
      contentClassName={styles['collapsibleContent']}
    >
      <ArrayFieldDescriptionTemplate
        fieldPathId={fieldPathId}
        description={uiOptions.description || schema.description}
        schema={schema}
        uiSchema={uiSchema}
        registry={registry}
      />
      {arrayItems}
    </Collapsible>
  )
}
