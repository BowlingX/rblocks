import { base, en, Faker } from '@faker-js/faker'
import { v7 } from 'uuid'

/** A seeded faker for one part of the seed: the same seed and label always draw the same values. */
export function fakerFor(seed: number, label: string) {
  const faker = new Faker({ locale: [en, base] })
  faker.seed([seed, ...Array.from(label, (char) => char.codePointAt(0)!)])
  return faker
}

/** A uuidv7 at `msecs` whose random part comes from `faker`, so planned ids reproduce. */
export function uuid7(faker: Faker, msecs: number) {
  return v7({
    msecs,
    random: Uint8Array.from({ length: 16 }, () => faker.number.int(255)),
  })
}
