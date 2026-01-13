import type { DropTarget, OverlayRect } from './editor-store'

// =============================================================================
// SELECTION OVERLAY
// =============================================================================

interface SelectionOverlayProps {
  rect: OverlayRect
  color: string
  label?: string
  isDragging?: boolean
}

export function SelectionOverlay({
  rect,
  color,
  label,
  isDragging,
}: SelectionOverlayProps) {
  return (
    <div
      style={{
        position: 'fixed',
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        outline: `2px solid ${color}`,
        pointerEvents: 'none',
        boxSizing: 'border-box',
        opacity: isDragging ? 0.5 : 1,
        zIndex: 1001,
      }}
    >
      {label && (
        <span
          style={{
            position: 'absolute',
            top: -20,
            left: 0,
            background: color,
            color: 'white',
            fontSize: '11px',
            padding: '2px 6px',
            borderRadius: '3px',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
      )}
    </div>
  )
}

// =============================================================================
// DROP INDICATOR
// =============================================================================

interface DropIndicatorProps {
  target: DropTarget
}

export function DropIndicator({ target }: DropIndicatorProps) {
  const { rect, position, direction } = target
  const lineThickness = 4

  let top: number
  let left: number
  let width: number
  let height: number
  let background = '#3b82f6'
  let border: string | undefined

  if (position === 'inside') {
    top = rect.top
    left = rect.left
    width = rect.width
    height = rect.height
    background = 'rgba(59, 130, 246, 0.1)'
    border = '2px dashed #3b82f6'
  } else if (direction === 'horizontal') {
    top = rect.top
    left =
      position === 'before'
        ? rect.left - lineThickness / 2
        : rect.left + rect.width - lineThickness / 2
    width = lineThickness
    height = rect.height
  } else {
    top =
      position === 'before'
        ? rect.top - lineThickness / 2
        : rect.top + rect.height - lineThickness / 2
    left = rect.left
    width = rect.width
    height = lineThickness
  }

  return (
    <div
      style={{
        position: 'fixed',
        top,
        left,
        width,
        height,
        background,
        border,
        borderRadius: '4px',
        pointerEvents: 'none',
        boxSizing: 'border-box',
        zIndex: 1001,
      }}
    />
  )
}
