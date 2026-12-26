import type {
  ScenarioDefinition,
  ScenarioScript,
} from '@rblocks/core/editor/virtual-room'

import { scenarioActs } from '@rblocks/core/editor/virtual-room'

import { demoCopy } from './copy'
import { AGENT_ID, HUMAN_ID } from './participants'
import { demoSchemas } from './registry'
import { rt, rtEmpty } from './richtext'

const act = scenarioActs<typeof demoSchemas>()

function* writeHero(): ScenarioScript {
  yield act.add({
    parent: 'root',
    component: 'hero',
    as: 'hero',
    name: 'Hero',
    props: {
      eyebrow: rt('inline', demoCopy.hero.eyebrow),
      title: rtEmpty('heading'),
      subtitle: rtEmpty('paragraph'),
      primaryCtaLabel: rtEmpty('inline'),
      secondaryCtaLabel: rtEmpty('inline'),
      accent: '#7c5cff',
      density: 14,
      intensity: 0.9,
      backdrop: 'blocks',
    },
  })
  yield act.reveal({ node: '@hero', align: 'start' })
  yield act.type<'hero'>({
    node: '@hero',
    path: 'title',
    text: demoCopy.hero.title,
    cps: 22,
  })
  yield act.wait(400)
  yield act.type<'hero'>({
    node: '@hero',
    path: 'subtitle',
    text: demoCopy.hero.subtitle,
    cps: 48,
  })
  yield act.props<'hero'>({
    node: '@hero',
    values: {
      primaryCtaLabel: rt('inline', demoCopy.hero.primaryCta),
      secondaryCtaLabel: rt('inline', demoCopy.hero.secondaryCta),
    },
  })
}

function* writeFeaturesIntro(): ScenarioScript {
  yield act.add({
    parent: 'root',
    component: 'features',
    as: 'features',
    name: 'Why reactive blocks',
    props: {
      title: rtEmpty('heading', 2),
      intro: rtEmpty('paragraph'),
    },
  })
  yield act.reveal({ node: '@features' })
  yield act.type<'features'>({
    node: '@features',
    path: 'title',
    text: demoCopy.features.title,
    cps: 28,
  })
  yield act.type<'features'>({
    node: '@features',
    path: 'intro',
    text: demoCopy.features.intro,
    cps: 55,
  })
}

function* writeFeatures(): ScenarioScript {
  yield* writeFeaturesIntro()
  const items = demoCopy.features.items
  const lastIndex = items.length - 1
  for (const [index, item] of items.entries()) {
    yield act.add({
      parent: '@features:items',
      component: 'feature',
      as: `feature-${index}`,
      name: item.name,
      props: {
        icon: item.icon,
        title: rtEmpty('inline'),
        body: rtEmpty('paragraph'),
      },
    })
    yield act.reveal({ node: `@feature-${index}` })
    yield act.type<'feature'>({
      node: `@feature-${index}`,
      path: 'title',
      text: item.title,
      cps: 30,
    })
    if (index !== lastIndex) {
      yield act.type<'feature'>({
        node: `@feature-${index}`,
        path: 'body',
        text: item.body,
        cps: 55,
      })
    }
    yield act.wait(300)
  }
}

function* agentScript(): ScenarioScript {
  yield act.wait(100)
  yield* writeHero()
  yield act.wait(900)
  yield* writeFeatures()
  yield act.wait(1_000)
  yield act.add({
    parent: 'root',
    component: 'quote',
    as: 'quote',
    name: 'Reader note',
  })
  yield act.reveal({ node: '@quote' })
  yield act.wait(1_200)
  yield act.add({
    parent: 'root',
    component: 'cta',
    as: 'cta',
    name: 'Get started',
    props: { headline: rtEmpty('heading', 2) },
  })
  yield act.reveal({ node: '@cta' })
  yield act.type<'cta'>({
    node: '@cta',
    path: 'headline',
    text: demoCopy.cta.headline,
    cps: 26,
  })
  yield act.wait(1_400)
  yield act.fit()
}

function* humanScript(): ScenarioScript {
  yield act.waitFor({ ref: '@features' })
  yield act.wait(2_000)
  yield act.pointer({ to: '@hero', durationMs: 1_400 })
  yield act.wait(400)
  yield act.props<'hero'>({ node: '@hero', values: { accent: '#0ea5e9' } })
  yield act.wait(1_200)
  yield act.pointerAway()
  yield act.waitFor({ ref: '@feature-3' })
  yield act.pointer({ to: '@feature-3' })
  yield act.type<'feature'>({
    node: '@feature-3',
    path: 'body',
    text: demoCopy.features.items[3]!.body,
    cps: 30,
    jitter: 0.4,
  })
  yield act.wait(1_500)
  yield act.pointerAway()
}

export function buildExampleScenario(): ScenarioDefinition {
  return {
    tracks: [
      { participant: AGENT_ID, script: agentScript },
      { participant: HUMAN_ID, script: humanScript },
    ],
  }
}
