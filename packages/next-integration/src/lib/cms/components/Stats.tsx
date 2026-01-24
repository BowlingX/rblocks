import type { StatsProps } from '../schemas/stats.schema';

export function Stats({ eyebrow, title, description, stats }: StatsProps) {
  return (
    <section className="bg-gray-900 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="mx-auto max-w-2xl lg:max-w-none">
          <div className="text-center">
            {eyebrow && (
              <p className="text-base font-semibold leading-7 text-indigo-400">
                {eyebrow}
              </p>
            )}
            <div className="mt-2">{title}</div>
            <div className="mt-6 mx-auto max-w-xl">{description}</div>
          </div>
          <dl className="mt-16 grid grid-cols-1 gap-0.5 overflow-hidden rounded-2xl text-center sm:grid-cols-2 lg:grid-cols-4">
            {stats?.map((stat) => (
              <div key={stat.label} className="flex flex-col bg-white/5 p-8">
                <dt className="text-sm font-semibold leading-6 text-gray-300">
                  {stat.label}
                </dt>
                <dd className="order-first text-3xl font-semibold tracking-tight text-white">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
