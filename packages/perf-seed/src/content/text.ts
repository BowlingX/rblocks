import type { Faker } from '@faker-js/faker'

import { upperFirst } from 'es-toolkit'

const PLACES = [
  'Oia',
  'Fira',
  'Elounda',
  'Chania',
  'Psarou',
  'Lindos',
  'Naxos',
  'Hydra',
  'Corfu',
  'Paxos',
  'Milos',
  'Paros',
  'Sifnos',
  'Folegandros',
  'Kefalonia',
  'Zakynthos',
  'Rhodes',
  'Kos',
  'Patmos',
  'Syros',
  'Tinos',
  'Andros',
  'Ikaria',
  'Amorgos',
  'Skiathos',
  'Skopelos',
  'Lefkada',
  'Ithaca',
  'Kythira',
  'Monemvasia',
]
const LINKING_VERBS = [
  'looks over',
  'opens onto',
  'leads down to',
  'hides',
  'frames',
  'ends at',
  'surrounds',
  'faces',
  'shelters',
  'welcomes',
  'pairs with',
  'follows',
]

export function place(faker: Faker) {
  return faker.helpers.arrayElement(PLACES)
}

/** A short title such as "Golden terrace of Naxos". */
export function title(faker: Faker) {
  return upperFirst(
    `${faker.word.adjective()} ${faker.word.noun()} of ${place(faker)}`,
  )
}

/** An English sentence over faker's word lists, for a realistic spread of search terms. */
export function sentence(faker: Faker) {
  const parts = [
    `the ${faker.word.adjective()} ${faker.word.noun()}`,
    faker.helpers.arrayElement(LINKING_VERBS),
    `a ${faker.word.adjective()} ${faker.word.noun()}`,
  ]
  if (faker.datatype.boolean(0.5)) parts.push(`near ${place(faker)}`)
  return `${upperFirst(parts.join(' '))}.`
}
