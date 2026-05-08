import {
  type MouseEvent,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  DndContext,
  type DragEndEvent,
  type DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import {
  type ArrayFieldTemplateProps,
  type ErrorSchema,
  type FieldPathList,
  type RJSFSchema,
  type StrictRJSFSchema,
  buttonId,
  descriptionId,
  getTemplate,
  getUiOptions,
} from '@rjsf/utils'

import { Collapsible } from '#ui/collapsible'
import { useFormNavigationOptional } from '#ui/form/json-form/theme/form-navigation-context.jsx'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { ObjectPreview } from '#ui/form/json-form/theme/templates/object-field/object-preview.jsx'
import { getDepth } from '#ui/form/json-form/theme/templates/object-field/utils.js'

import { LazyArrayItemContext } from './lazy-item-context.js'
import styles from './styles.module.css'
import {
  type ArrayVirtualizer,
  VirtualizedSortableItems,
} from './virtualized-items.js'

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
  const [isOpen, setIsOpen] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(null)
  const virtualizerRef = useRef<ArrayVirtualizer | null>(null)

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

  const expand = useCallback(() => {
    setIsOpen(true)
  }, [])

  const isExpanded = useCallback(() => isOpen, [isOpen])

  const scrollToField = useCallback(
    (targetFieldId: string) => {
      if (!targetFieldId.startsWith(`${fieldId}_`)) return
      const v = virtualizerRef.current
      if (!v) return
      const scrollEl = v.scrollElement
      if (!scrollEl || scrollEl.clientHeight === 0) return
      const rest = targetFieldId.slice(fieldId.length + 1)
      const indexStr = rest.split('_')[0]
      const index = Number(indexStr)
      if (!Number.isFinite(index) || index < 0) return
      v.scrollToIndex(index, { align: 'auto', behavior: 'auto' })
    },
    [fieldId],
  )

  // Register this array with the navigation context.
  // - At depth 0/1 it owns its own collapsible expansion.
  // - At depth ≥ 2 it lives inside an ObjectPreview popover that handles
  //   expansion, but we still need to register so that scrollToField can
  //   unroll the virtualizer when navigating to a contained field.
  useEffect(() => {
    if (!navigation) return

    if (depth >= 2) {
      return navigation.registerContainer(fieldId, {
        expand: () => {},
        isExpanded: () => true,
        scrollToField,
      })
    }

    return navigation.registerContainer(fieldId, {
      expand,
      isExpanded,
      scrollToField,
    })
  }, [navigation, fieldId, expand, isExpanded, scrollToField, depth])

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

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(String(event.active.id))
  }, [])

  const handleDragCancel = useCallback(() => {
    setActiveId(null)
  }, [])

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveId(null)
      const { active, over } = event

      if (over && active.id !== over.id) {
        const oldIndex = items.findIndex((item) => item.key === active.id)
        const newIndex = items.findIndex((item) => item.key === over.id)

        if (oldIndex !== -1 && newIndex !== -1) {
          const itemProps = (
            items[oldIndex] as ReactElement<InternalArrayFieldProps>
          ).props
          itemProps.handleReorderItems(null, oldIndex, newIndex)
        }
      }
    },
    [items],
  )

  const isUnion = useMemo(() => {
    const itemSchema = schema.items
    if (
      !itemSchema ||
      typeof itemSchema !== 'object' ||
      Array.isArray(itemSchema)
    ) {
      return false
    }
    return Boolean(itemSchema.anyOf || itemSchema.oneOf)
  }, [schema.items])

  // Button templates are not overridden in the uiSchema
  const {
    ButtonTemplates: { AddButton },
  } = registry.templates

  const arrayItems = (
    <LazyArrayItemContext value={depth >= 1}>
      {items.length === 0 ? (
        <div className={styles['emptyState']}>No items</div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragCancel={handleDragCancel}
          onDragEnd={handleDragEnd}
        >
          <VirtualizedSortableItems
            items={items}
            isUnion={isUnion}
            activeId={activeId}
            virtualizerRef={virtualizerRef}
          />
        </DndContext>
      )}
    </LazyArrayItemContext>
  )

  // Array content with add button (for popover mode)
  const arrayContentWithAddButton = (
    <>
      {arrayItems}
      {canAdd && (
        <AddButton
          id={buttonId(fieldPathId, 'add')}
          onClick={onAddClick}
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
        onClick={onAddClick}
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
