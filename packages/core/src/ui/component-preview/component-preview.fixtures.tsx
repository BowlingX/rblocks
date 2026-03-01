import type { CSSProperties } from 'react'

const reset: CSSProperties = {
  margin: 0,
  padding: 0,
  boxSizing: 'border-box',
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
}

export function MockHero({
  title,
  subtitle,
}: {
  title: string
  subtitle: string
}) {
  return (
    <section
      style={{
        ...reset,
        background: 'linear-gradient(to right, #4f46e5, #7c3aed)',
        padding: '96px 32px',
        textAlign: 'center',
        color: '#fff',
      }}
    >
      <h1
        style={{
          ...reset,
          fontSize: 48,
          fontWeight: 700,
          lineHeight: 1.1,
          maxWidth: 768,
          margin: '0 auto 16px',
        }}
      >
        {title || 'Welcome to Our Platform'}
      </h1>
      <p
        style={{
          ...reset,
          fontSize: 20,
          color: '#c7d2fe',
          maxWidth: 640,
          margin: '0 auto 32px',
        }}
      >
        {subtitle ||
          'Build something amazing with our powerful tools and integrations.'}
      </p>
      <button
        type="button"
        style={{
          ...reset,
          background: 'light-dark(#fff, #1e1b4b)',
          color: 'light-dark(#4338ca, #c7d2fe)',
          padding: '12px 32px',
          borderRadius: 8,
          fontWeight: 600,
          fontSize: 16,
          border: 'none',
          cursor: 'pointer',
        }}
      >
        Get Started
      </button>
    </section>
  )
}

export function MockCard({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div
      style={{
        ...reset,
        background: 'light-dark(#fff, #1f2937)',
        padding: 24,
      }}
    >
      <div
        style={{
          background: 'light-dark(#e5e7eb, #374151)',
          borderRadius: 8,
          height: 160,
          marginBottom: 16,
        }}
      />
      <h3
        style={{
          ...reset,
          fontSize: 18,
          fontWeight: 600,
          color: 'light-dark(#111827, #f9fafb)',
          marginBottom: 8,
        }}
      >
        {title || 'Card Title'}
      </h3>
      <p
        style={{
          ...reset,
          fontSize: 14,
          color: 'light-dark(#4b5563, #9ca3af)',
          lineHeight: 1.5,
        }}
      >
        {description || 'A brief description of this card content.'}
      </p>
    </div>
  )
}

export function MockPricing({
  plan,
  price,
  features,
}: {
  plan: string
  price: string
  features: string[]
}) {
  return (
    <div
      style={{
        ...reset,
        background: 'light-dark(#fff, #1f2937)',
        padding: 32,
        textAlign: 'center',
      }}
    >
      <h3
        style={{
          ...reset,
          fontSize: 18,
          fontWeight: 600,
          color: 'light-dark(#111827, #f9fafb)',
          marginBottom: 8,
        }}
      >
        {plan || 'Pro'}
      </h3>
      <div
        style={{
          ...reset,
          fontSize: 36,
          fontWeight: 700,
          color: 'light-dark(#111827, #f9fafb)',
          marginBottom: 24,
        }}
      >
        {price || '$29'}
        <span
          style={{
            fontSize: 16,
            fontWeight: 400,
            color: 'light-dark(#6b7280, #9ca3af)',
          }}
        >
          /mo
        </span>
      </div>
      <ul
        style={{
          ...reset,
          listStyle: 'none',
          textAlign: 'left',
          fontSize: 14,
          color: 'light-dark(#4b5563, #9ca3af)',
          marginBottom: 32,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {(
          features ?? ['10 projects', 'Unlimited users', 'Priority support']
        ).map((f) => (
          <li key={f} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: '#22c55e' }}>&#10003;</span> {f}
          </li>
        ))}
      </ul>
      <button
        type="button"
        style={{
          ...reset,
          width: '100%',
          background: 'light-dark(#4f46e5, #6366f1)',
          color: '#fff',
          padding: '8px 0',
          borderRadius: 8,
          fontWeight: 500,
          fontSize: 16,
          border: 'none',
          cursor: 'pointer',
        }}
      >
        Choose Plan
      </button>
    </div>
  )
}
