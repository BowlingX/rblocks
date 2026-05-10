import { useCallback } from 'react'

import {
  type CustomControlProps,
  defineCustomControls,
} from '@rblocks/core/ui/form/json-form'

function StarButton({
  id,
  rating,
  active,
  onSelect,
}: {
  id?: string
  rating: number
  active: boolean
  onSelect: (rating: number) => void
}) {
  const handleClick = useCallback(() => onSelect(rating), [rating, onSelect])
  return (
    <button
      id={id}
      type="button"
      aria-label={`${rating} star${rating === 1 ? '' : 's'}`}
      aria-pressed={active}
      onClick={handleClick}
    >
      {active ? '★' : '☆'}
    </button>
  )
}

export function StarRating({
  id,
  value,
  onChange,
}: CustomControlProps<number>) {
  const current = value ?? 0
  return (
    <div role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((rating, index) => (
        <StarButton
          key={rating}
          id={index === 0 ? id : undefined}
          rating={rating}
          active={rating <= current}
          onSelect={onChange}
        />
      ))}
    </div>
  )
}

export const customControls = defineCustomControls({ starRating: StarRating })
