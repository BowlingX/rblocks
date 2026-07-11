import type { ReactNode } from 'react'

import type { IntlShape } from 'react-intl'

import { Film, ImagePlus } from 'lucide-react'

import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { RichTextAssetsMeta, SingleBlockConfig } from '#schema'

import { hasBlockAssetKinds, resolveBlockAssetAccept } from '#tiptap/toolbar'

import { messages } from './richtext-slash-menu.lang.js'

export interface SlashCommand {
  id: string
  label: string
  keywords: readonly string[]
  icon: ReactNode
  kind: 'asset'
  accept: AssetKind[]
}

export interface SlashAvailabilityConfig {
  singleBlock?: SingleBlockConfig | null
  assets?: RichTextAssetsMeta | null
}

const IMAGE_ICON = <ImagePlus />
const VIDEO_ICON = <Film />

export function buildSlashCommands(
  assets: RichTextAssetsMeta | null | undefined,
  intl: IntlShape,
): SlashCommand[] {
  const accepted = resolveBlockAssetAccept(assets)
  const commands: SlashCommand[] = []
  if (accepted.includes('image')) {
    commands.push({
      id: 'image',
      label: intl.formatMessage(messages.image),
      keywords: ['image', 'img', 'photo', 'picture', 'media'],
      icon: IMAGE_ICON,
      kind: 'asset',
      accept: ['image'],
    })
  }
  if (accepted.includes('video')) {
    commands.push({
      id: 'video',
      label: intl.formatMessage(messages.video),
      keywords: ['video', 'movie', 'media'],
      icon: VIDEO_ICON,
      kind: 'asset',
      accept: ['video'],
    })
  }
  return commands
}

export function hasSlashCommands({
  singleBlock,
  assets,
}: SlashAvailabilityConfig): boolean {
  return !singleBlock && hasBlockAssetKinds(assets)
}

interface FilterableCommand {
  label: string
  keywords: readonly string[]
}

function rankCommand(
  command: FilterableCommand,
  needle: string,
): number | null {
  const label = command.label.toLocaleLowerCase()
  if (label.startsWith(needle)) return 0
  if (label.includes(needle)) return 1
  return command.keywords.some((keyword) => keyword.includes(needle)) ? 2 : null
}

export function filterSlashCommands<T extends FilterableCommand>(
  commands: readonly T[],
  query: string,
): T[] {
  if (!query) return [...commands]
  const needle = query.toLocaleLowerCase()
  return commands
    .flatMap((command) => {
      const rank = rankCommand(command, needle)
      return rank === null ? [] : [{ command, rank }]
    })
    .toSorted((a, b) => a.rank - b.rank)
    .map((entry) => entry.command)
}
