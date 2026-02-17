import type { ShowcaseProps } from '../schemas/showcase.schema'

const calloutStyles = {
  info: 'border-blue-200 bg-blue-50 text-blue-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  success: 'border-green-200 bg-green-50 text-green-900',
}

export function Showcase({ heading, items }: ShowcaseProps) {
  return (
    <section className="bg-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-2xl lg:text-center">{heading}</div>
        <div className="mx-auto mt-16 grid max-w-2xl grid-cols-1 gap-8 sm:mt-20 lg:max-w-none lg:grid-cols-3">
          {items?.map((item, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: items don't have stable IDs
            <div key={index}>
              {item.variant === 'text' && (
                <div
                  className={`rounded-xl border-2 p-6 ${calloutStyles[item.style] ?? calloutStyles.info}`}
                >
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm">{item.body}</p>
                </div>
              )}
              {item.variant === 'image' && (
                <div className="overflow-hidden rounded-xl">
                  {/** biome-ignore lint/performance/noImgElement: demo purposes only */}
                  <img
                    src={item.src}
                    alt={item.alt}
                    className="aspect-[3/2] w-full object-cover"
                  />
                  {item.caption && (
                    <p className="mt-2 text-sm text-gray-500">{item.caption}</p>
                  )}
                </div>
              )}
              {item.variant === 'video' && (
                <div className="overflow-hidden rounded-xl bg-gray-900">
                  <video
                    src={item.url}
                    poster={item.poster}
                    autoPlay={item.autoplay}
                    controls
                    muted={item.autoplay}
                    className="aspect-video w-full"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
