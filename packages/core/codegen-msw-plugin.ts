import { convertFactory } from '@graphql-codegen/visitor-plugin-common'
import { upperFirst } from 'es-toolkit'
import {
  type DefinitionNode,
  type DocumentNode,
  Kind,
  type OperationDefinitionNode,
} from 'graphql'

interface Source {
  document?: DocumentNode
}

interface MswConfig {
  link: { name: string; endpoint: string }
  documentsModule: string
  unmaskedModule: string
}

const convert = convertFactory({})

function mockOf(definition: OperationDefinitionNode, link: string) {
  const { operation } = definition
  const type = convert(definition, { suffix: upperFirst(operation) })
  const types = `${type}, ${type}Variables`
  const [resolver, options] =
    operation === 'subscription'
      ? ['GraphQLSubscriptionResolver', 'GraphQLSubscriptionHandlerOptions']
      : ['GraphQLResponseResolver', 'RequestHandlerOptions']
  const document = convert(definition, { suffix: 'Document' })
  return `export type ${type} = Unmasked<Gql.${type}>
export type ${type}Variables = Gql.${type}Variables

export const mock${type}${upperFirst(link)} = (
  resolver: ${resolver}<${types}>,
  options?: ${options},
) => ${link}.${operation}<${types}>(Gql.${document}, resolver, options)`
}

function emitted(definition: DefinitionNode, link: string) {
  if (definition.kind === Kind.FRAGMENT_DEFINITION) {
    const type = convert(definition, { suffix: 'Fragment' })
    return [`export type ${type} = Unmasked<Gql.${type}>`]
  }
  return definition.kind === Kind.OPERATION_DEFINITION && definition.name
    ? [mockOf(definition, link)]
    : []
}

/** msw mocks over the client preset's typed documents; each resolver answers with its operation's unmasked result. */
export const plugin = (
  _schema: unknown,
  documents: readonly Source[],
  { link, documentsModule, unmaskedModule }: MswConfig,
) =>
  [
    [
      "import { graphql, type GraphQLResponseResolver, type GraphQLSubscriptionHandlerOptions, type GraphQLSubscriptionResolver } from 'msw/graphql'",
      "import type { RequestHandlerOptions } from 'msw'",
      '',
      `import * as Gql from '${documentsModule}'`,
      `import type { Unmasked } from '${unmaskedModule}'`,
    ].join('\n'),
    `const ${link.name} = graphql.link('${link.endpoint}')`,
    ...documents
      .flatMap((file) => file.document?.definitions ?? [])
      .flatMap((definition) => emitted(definition, link.name)),
  ].join('\n\n') + '\n'
