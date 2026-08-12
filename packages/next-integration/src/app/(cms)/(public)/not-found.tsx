import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="bg-sand flex min-h-[60vh] flex-col items-center justify-center gap-6 px-8 py-24 text-center">
      <p className="text-gold text-sm tracking-[0.3em] uppercase">404</p>
      <h1 className="font-display text-navy text-4xl">Page not found</h1>
      <p className="text-slate-muted max-w-md">
        The page you are looking for does not exist or may have moved.
      </p>
      <Link
        className="text-navy decoration-gold underline underline-offset-4"
        href="/"
      >
        Back to the homepage
      </Link>
    </main>
  )
}
