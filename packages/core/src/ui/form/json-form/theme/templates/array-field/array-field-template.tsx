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
import { useIntl } from 'react-intl'

import { Collapsible } from '#ui/collapsible'
import { messages } from '#ui/form/json-form/json-form.lang.js'
import { useFormNavigationOptional } from '#ui/form/json-form/theme/form-navigation-context.jsx'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { ObjectPreview } from '#ui/form/json-form/theme/templates/object-field/object-preview.jsx'
import { getDepth } from '#ui/form/json-form/theme/templates/object-field/utils.js'

import { LazyArrayItemContext } from './lazy-item-context.js'
import { ArrayOrderableContext } from './orderable-context.js'
import { ArrayRemovalLockedContext } from './removal-lock-context.js'
import styles from './styles.module.css'
import {
  type ArrayVirtualizer,
  VirtualizedSortableItems,
} from './virtualized-items.js'

function arrayPreview(
  data: unknown,
  emptyLabel: string,
  itemCountLabel: (count: number) => string,
) {
  const arr = Array.isArray(data) ? data : []
  const count = arr.length
  if (count === 0) return emptyLabel
  return itemCountLabel(count)
}

const POINTER_SENSOR_OPTIONS = {
  activationConstraint: { distance: 8 },
}

const KEYBOARD_SENSOR_OPTIONS = {
  coordinateGetter: sortableKeyboardCoordinates,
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

  const intl = useIntl()
  const navigation = useFormNavigationOptional()
  const [isOpen, setIsOpen] = useState(true)
  const [activeId, setActiveId] = useState<string | null>(null)
  const virtualizerRef = useRef<ArrayVirtualizer | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, KEYBOARD_SENSOR_OPTIONS),
  )
  const showOptionalDataControlInTitle = !readonly && !disabled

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

  // At depth 0/1 the array owns its collapsible. At depth ≥ 2 the surrounding
  // ObjectPreview popover handles expansion; this entry only contributes
  // `scrollToField` so the virtualizer can unroll while navigating.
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

  const preview = useCallback(
    (data: unknown) =>
      arrayPreview(data, intl.formatMessage(messages.empty), (count: number) =>
        intl.formatMessage(messages.itemCount, { count }),
      ),
    [intl],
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

  const addable = uiOptions.addable !== false
  const orderable = uiOptions.orderable !== false && !readonly && !disabled

  const minItems = typeof schema.minItems === 'number' ? schema.minItems : 0
  const removalLocked = items.length <= minItems

  const sortableItems = (
    <VirtualizedSortableItems
      items={items}
      isUnion={isUnion}
      activeId={activeId}
      virtualizerRef={virtualizerRef}
    />
  )

  const arrayItems = (
    <ArrayRemovalLockedContext value={removalLocked}>
      <ArrayOrderableContext value={orderable}>
        <LazyArrayItemContext value={depth >= 1}>
          {items.length === 0 ? (
            <div className={styles['emptyState']}>
              {intl.formatMessage(messages.noItems)}
            </div>
          ) : orderable ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragCancel={handleDragCancel}
              onDragEnd={handleDragEnd}
            >
              {sortableItems}
            </DndContext>
          ) : (
            sortableItems
          )}
        </LazyArrayItemContext>
      </ArrayOrderableContext>
    </ArrayRemovalLockedContext>
  )

  const arrayContentWithAddButton = (
    <>
      {arrayItems}
      {addable && (
        <AddButton
          id={buttonId(fieldPathId, 'add')}
          onClick={onAddClick}
          disabled={disabled || readonly || !canAdd}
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
        preview={preview}
      >
        <div className={styles['popoverContent']}>
          {arrayContentWithAddButton}
        </div>
      </ObjectPreview>
    )
  }

  // At depth 0-1, render as collapsible
  const suffix = addable && (
    <div className={styles['suffix']}>
      <AddButton
        id={buttonId(fieldPathId, 'add')}
        onClick={onAddClick}
        disabled={disabled || readonly || !canAdd}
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
