import Link from 'next/link'

const links = [
  { text: 'Imprint', href: '/imprint' },
  { text: 'Privacy', href: '/privacy' },
  { text: 'License (MPL-2.0)', href: '/license' },
]

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t text-sm text-fd-muted-foreground">
      <div className="mx-auto flex w-full max-w-350 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-6">
        <p>Made with ❤️ by David Heidrich in Berlin</p>
        <nav aria-label="Legal" className="flex gap-4">
          {links.map(({ text, href }) => (
            <Link
              key={href}
              href={href}
              className="transition-colors hover:text-fd-accent-foreground"
            >
              {text}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}
