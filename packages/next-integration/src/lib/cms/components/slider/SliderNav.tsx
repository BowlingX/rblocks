import { ChevronLeft, ChevronRight } from 'lucide-react'

interface SliderNavProps {
  selected: number
  count: number
  onPrev: () => void
  onNext: () => void
}

export function SliderNav({ selected, count, onPrev, onNext }: SliderNavProps) {
  return (
    <div className="pointer-events-auto flex items-center gap-4">
      <span className="font-display text-[15px] tracking-[0.12em] text-sand/85">
        {String(selected + 1).padStart(2, '0')} /{' '}
        {String(count).padStart(2, '0')}
      </span>
      <button
        type="button"
        onClick={onPrev}
        aria-label="Previous slide"
        className="flex h-12 w-12 items-center justify-center rounded-full border border-sand/40 text-sand transition-colors hover:border-gold"
      >
        <ChevronLeft size={16} />
      </button>
      <button
        type="button"
        onClick={onNext}
        aria-label="Next slide"
        className="flex h-12 w-12 items-center justify-center rounded-full border border-sand/40 text-sand transition-colors hover:border-gold"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  )
}
