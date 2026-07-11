import { describe, expect, it } from 'vitest'

import { filterSlashCommands } from './slash-commands.js'

const command = (label: string, keywords: string[] = []) => ({
  label,
  keywords,
})

describe('filterSlashCommands', () => {
  it('returns all commands for an empty query', () => {
    const commands = [command('Image'), command('Video')]
    expect(filterSlashCommands(commands, '')).toEqual(commands)
  })

  it('ranks label prefix matches before label substring matches', () => {
    const divider = command('Divider')
    const video = command('Video')
    expect(filterSlashCommands([divider, video], 'vid')).toEqual([
      video,
      divider,
    ])
  })

  it('ranks keyword matches last', () => {
    const image = command('Image', ['photo'])
    const photograph = command('Photograph')
    expect(filterSlashCommands([image, photograph], 'pho')).toEqual([
      photograph,
      image,
    ])
  })

  it('matches case-insensitively', () => {
    expect(filterSlashCommands([command('Image')], 'IMA')).toHaveLength(1)
  })

  it('excludes commands without a match', () => {
    expect(filterSlashCommands([command('Image', ['photo'])], 'zzz')).toEqual(
      [],
    )
  })
})
