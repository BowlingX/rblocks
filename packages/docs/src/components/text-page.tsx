import type { ReactNode } from 'react'

interface TextPageProps {
  title: string
  /** Sits at the end of the title's row. */
  actions?: ReactNode
  children: ReactNode
}

export function TextPage({ title, actions, children }: TextPageProps) {
  return (
    <div className="mx-auto w-full max-w-[900px] px-4 py-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {title}
        </h1>
        {actions}
      </div>
      {children}
    </div>
  )
}
