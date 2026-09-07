import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="hello">
      <h1>Page not found</h1>
      <p>This page does not exist or is not published yet.</p>
      <Link href="/">Back to the homepage</Link>
    </main>
  )
}
