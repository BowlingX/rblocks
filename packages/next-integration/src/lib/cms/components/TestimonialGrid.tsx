import { useMemo } from 'react'

import type { TestimonialGridProps } from '../schemas/testimonial-grid.schema'

function QuoteMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="24"
      height="20"
      viewBox="0 0 24 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M0 10.4C0 4.672 3.864 0.672 9.36 0L10.2 1.872C7.2 2.736 5.4 5.328 5.16 7.92H9.6V19.2H0V10.4ZM13.8 10.4C13.8 4.672 17.664 0.672 23.16 0L24 1.872C21 2.736 19.2 5.328 18.96 7.92H23.4V19.2H13.8V10.4Z" />
    </svg>
  )
}

export function TestimonialGrid({
  padding = 64,
  backgroundColor = '#0f2a3d',
  testimonials,
}: TestimonialGridProps) {
  const sectionStyle = useMemo(
    () => ({
      backgroundColor,
      paddingTop: padding,
      paddingBottom: padding,
    }),
    [backgroundColor, padding],
  )
  return (
    <section style={sectionStyle}>
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {testimonials?.map((testimonial, id) => (
            <div
              // oxlint-disable-next-line react/no-array-index-key
              key={`${testimonial.readMoreUrl}_${id}`}
              className="relative flex flex-col justify-between rounded-2xl bg-white p-8"
            >
              <div>
                <QuoteMark className="mb-4 text-gray-200" />
                <div className="line-clamp-5">{testimonial.quote}</div>
                {testimonial.readMoreUrl && (
                  <a
                    href={testimonial.readMoreUrl}
                    className="mt-3 inline-block text-sm font-semibold text-teal-600 hover:text-teal-700"
                  >
                    Read more
                  </a>
                )}
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  {testimonial.authorName}
                  {testimonial.subtitle}
                </div>
                <QuoteMark className="text-gray-200" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
