'use client'

import type { FeaturesProps } from '../schemas'

const gridCss =
  '[data-demo-features] [data-slot] { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }'

export function Features({ title, intro, slots }: FeaturesProps) {
  return (
    <section data-demo-features="" className="bg-white py-16 dark:bg-zinc-950">
      <style>{gridCss}</style>
      <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
        {title}
        <div className="mt-3">{intro}</div>
        <div className="mt-10">{slots.items}</div>
      </div>
    </section>
  )
}
