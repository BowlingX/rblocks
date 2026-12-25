'use client'

import {
  type ComponentProps,
  type ReactNode,
  type Ref,
  type RefObject,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'

import { cx } from 'cva'

import { useFormContainer } from '#ui/form/json-form/theme/form-navigation-context.jsx'
import { framelessPanels } from '#ui/panel'
import { Popover, useFormAnchorPositioner } from '#ui/popover'
import {
  PopoverStack,
  PopoverStackLayer,
  type PopoverStackStore,
  firstField,
  usePopoverStack,
} from '#ui/popover-stack'

import { PreviewInput } from '../templates/preview-input.js'
import { FieldsPage } from './fields-page.js'
import styles from './nested-fields.module.css'

interface NestedFieldsProps {
  fieldId: string
  /** Names the page that shows the fields. */
  title: string
  description?: ReactNode
  /** Props of the input that previews the fields and opens them. */
  preview: ComponentProps<typeof PreviewInput>
  /** Mounts when the page opens. */
  children: ReactNode
}

interface OpeningTriggerProps {
  preview: NestedFieldsProps['preview']
  id: string
  open: boolean
  onOpen: () => void
  ref?: Ref<HTMLInputElement>
}

/** The preview on its own, opening something that isn't mounted yet. */
function OpeningTrigger({
  preview,
  id,
  open,
  onOpen,
  ref,
}: OpeningTriggerProps) {
  return (
    <PreviewInput
      {...preview}
      ref={ref}
      id={id}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={onOpen}
    />
  )
}

/** Fields inside a stack: they slide in as its next page. */
function PushedFields({
  fieldId,
  title,
  description,
  preview,
  children,
  stack,
}: NestedFieldsProps & { stack: PopoverStackStore }) {
  const pageId = useId()
  const [open, setOpen] = useState(false)
  const expand = useCallback(() => setOpen(true), [])
  const close = useCallback(() => setOpen(false), [])
  useFormContainer(fieldId, {
    expand,
    isExpanded: () => stack.isOpen(pageId),
    hold: stack.hold,
  })

  return (
    <>
      <OpeningTrigger
        preview={preview}
        id={fieldId}
        open={open}
        onOpen={expand}
      />
      <PopoverStackLayer id={pageId} open={open} label={title} onBack={close}>
        <FieldsPage title={title} description={description}>
          {children}
        </FieldsPage>
      </PopoverStackLayer>
    </>
  )
}

interface OpenedFieldsProps extends NestedFieldsProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  contentRef: RefObject<HTMLDivElement | null>
  /** Whether the form's navigation moved the popover, which then moves focus itself. */
  led: RefObject<boolean>
}

function OpenedFields({
  fieldId,
  title,
  description,
  preview,
  children,
  open,
  onOpenChange,
  contentRef,
  led,
}: OpenedFieldsProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const positionerProps = useFormAnchorPositioner(triggerRef, open)
  const triggerProps = useMemo(
    () => ({ nativeButton: false, id: fieldId, ref: triggerRef }),
    [fieldId],
  )
  const popupProps = useMemo(
    () => ({
      'aria-label': title,
      className: cx(styles['popup'], framelessPanels),
      initialFocus: (interaction: string) => {
        if (led.current) return false
        if (interaction === 'touch' || !contentRef.current) return true
        return firstField(contentRef.current) ?? true
      },
      finalFocus: () => !led.current,
    }),
    [title, led, contentRef],
  )

  return (
    <Popover
      renderTrigger={<PreviewInput {...preview} />}
      open={open}
      onOpenChange={onOpenChange}
      triggerProps={triggerProps}
      positionerProps={positionerProps}
      popupProps={popupProps}
    >
      <PopoverStack label={title}>
        <FieldsPage ref={contentRef} title={title} description={description}>
          {children}
        </FieldsPage>
      </PopoverStack>
    </Popover>
  )
}

/** Fields of the form itself: they open in a popover with a stack for what they nest, which mounts on the first opening. */
function FieldsPopover(props: NestedFieldsProps) {
  const { fieldId, preview } = props
  const [open, setOpen] = useState(false)
  const [hasOpened, setHasOpened] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const led = useRef(false)

  const show = useCallback(() => {
    setHasOpened(true)
    setOpen(true)
  }, [])
  const handleOpenChange = useCallback((next: boolean) => {
    led.current = false
    setOpen(next)
  }, [])
  useFormContainer(fieldId, {
    expand: () => {
      led.current = true
      show()
    },
    collapse: () => {
      led.current = true
      setOpen(false)
    },
    isExpanded: () => open && contentRef.current !== null,
  })

  if (!hasOpened) {
    return (
      <OpeningTrigger
        preview={preview}
        id={fieldId}
        open={false}
        onOpen={show}
      />
    )
  }
  return (
    <OpenedFields
      {...props}
      open={open}
      onOpenChange={handleOpenChange}
      contentRef={contentRef}
      led={led}
    />
  )
}

/**
 * Fields too deep to show in place: a preview that opens them in a popover
 * beside the form, or as the next page of the popover it is in.
 */
export function NestedFields(props: NestedFieldsProps) {
  const stack = usePopoverStack()
  return stack ? (
    <PushedFields {...props} stack={stack} />
  ) : (
    <FieldsPopover {...props} />
  )
}
