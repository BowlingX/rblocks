function thumbnail(from: string, to: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="32" height="32" fill="url(#g)"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export const hotelOptions = [
  {
    value: 'caldera',
    label: 'Adonis Caldera Suites',
    description: 'Oia, Santorini · 24 suites',
    image: thumbnail('#f4a261', '#2a9d8f'),
  },
  {
    value: 'elounda',
    label: 'Adonis Elounda Bay',
    description: 'Elounda, Crete · 86 rooms',
    image: thumbnail('#48cae4', '#023e8a'),
  },
  {
    value: 'blue',
    label: 'Adonis Blue',
    description: 'Psarou, Mykonos · 40 rooms',
    image: thumbnail('#90e0ef', '#0077b6'),
  },
  {
    value: 'palazzo',
    label: 'Adonis Palazzo',
    description: 'San Marco, Venice · 32 rooms',
    image: thumbnail('#e9c46a', '#9c6644'),
  },
  {
    value: 'riviera',
    label: 'Adonis Riviera',
    description: 'Vouliagmeni, Athens · 120 rooms',
  },
]
