import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-6 bg-sand px-8 py-24 text-center">
      <p className="text-sm tracking-[0.3em] text-gold uppercase">404</p>
      <h1 className="font-display text-4xl text-navy">Page not found</h1>
      <p className="max-w-md text-slate-muted">
        The page you are looking for does not exist or may have moved.
      </p>
      <Link
        className="text-navy underline decoration-gold underline-offset-4"
        href="/"
      >
        Back to the homepage
      </Link>
    </main>
  )
}
