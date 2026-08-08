export function DemoSkeleton() {
  return (
    <div className="flex h-full gap-4 p-4">
      <div className="hidden w-64 animate-pulse rounded-lg bg-zinc-100 lg:block dark:bg-zinc-900" />
      <div className="flex-1 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
      <div className="hidden w-64 animate-pulse rounded-lg bg-zinc-100 lg:block dark:bg-zinc-900" />
    </div>
  )
}
