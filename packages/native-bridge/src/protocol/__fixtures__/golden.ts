import type {
  EventType,
  PayloadInput,
  ReplyInput,
  RequestType,
} from '../catalog.js'
import type { Configure } from '../handshake.js'
import type { ContentLayout } from '../richtext.js'

import { readMessage, replyTo } from '../envelope.js'
import { type Messages, nativeMessages } from '../messages.js'
import { CAPABILITIES, PROTOCOL_VERSION } from '../version.js'

type Events = { [T in EventType<Messages>]: PayloadInput<Messages, T> }

type Exchanges = {
  [T in RequestType<Messages>]: readonly [
    PayloadInput<Messages, T>,
    ReplyInput<Messages, T>,
  ]
}

const DOCUMENT_ID = '3f2c1a9e-8b4d-4e6f-9a1b-2c3d4e5f6a7b'
const ASSET_ID = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d'
const ITEM_ID = '7d1e2f3a-4b5c-4d6e-8f9a-0b1c2d3e4f5a'
const VARIANT_ID = '9c8b7a6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d'

const insets = { top: 52, right: 320, bottom: 0, left: 280 }
const camera = { x: -120, y: -40, scale: 0.5 }

const view = { width: 393, height: 852 }
const peer = { protocol: PROTOCOL_VERSION, capabilities: [...CAPABILITIES] }
const configure: Configure = {
  ...peer,
  input: 'touch',
  insets,
  frames: [
    { frameId: 'page-1', width: 1024 },
    { frameId: 'page-3', width: 768 },
    { frameId: 'page-2', width: 375 },
  ],
  readOnly: false,
  locale: 'de',
  accent: { light: '#007aff', dark: '#0a84ff' },
  timeZone: 'Europe/Berlin',
}
const heroNode = {
  nodeId: 'hero',
  label: 'Hero',
  rects: [
    { frameId: 'page-1', rect: { x: 140, y: 80, width: 512, height: 180 } },
    { frameId: 'page-2', rect: { x: 760, y: 80, width: 187.5, height: 240 } },
  ],
}
const footerRects = {
  nodeId: 'footer',
  label: 'Footer',
  rects: [
    { frameId: 'page-1', rect: { x: 0, y: 3100, width: 1024, height: 210 } },
  ],
  isSymbol: true,
}
const heading = { nodeId: 'heading', fieldPath: 'title' }
const headingField = {
  target: { kind: 'node', nodeId: 'heading' },
  fieldPath: 'title',
} as const
const postBody = {
  schema: { kind: 'collection', collection: 'posts' },
  fieldPath: 'sections.0.body',
} as const
const bodyValue = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello' }] }],
}
const history = { canUndo: true, canRedo: false }
const toolbarState = {
  tools: {
    bold: { active: true, enabled: true },
    italic: { active: false, enabled: true },
    link: {
      active: true,
      enabled: true,
      value: {
        kind: 'document',
        document: { $link: true, id: DOCUMENT_ID, slugPath: 'docs/intro' },
        target: '_self',
        anchor: 'setup',
      },
    },
    alignLeft: { active: true, enabled: true },
    alignCenter: { active: false, enabled: true },
    bulletList: { active: false, enabled: true },
  },
  tag: 'h2',
  history,
  empty: false,
  focused: true,
} as const
const placement = {
  $asset: true,
  id: ASSET_ID,
  kind: 'image',
  alt: 'Harbour at dawn',
  caption: false,
  image: {
    crop: { x: 0.1, y: 0, width: 0.8, height: 1 },
    focus: { x: 0.5, y: 0.4 },
    rotate: 90,
  },
  watermarkPosition: 'se',
  metadata: { credit: 'Ada' },
} as const
const remoteUser = {
  clientId: 2_840_123_771,
  name: 'Ada Lovelace',
  color: '#1e88e5',
  avatarUrl: 'https://cms.example.com/api/avatars/7a1d6a0e.webp',
}
const target = { targetId: 'hero', position: 'after' } as const
const issue = {
  code: 'too_small',
  message: 'Too small: expected string to have >=1 characters',
  path: ['title'],
}
const helpOption = {
  value: 'help',
  label: 'Help',
  description: 'Support articles',
  selectable: true,
}

const route = {
  treeRowId: 'c9a1f0de-2b7e-4c55-9e1a-0f6b8d2c4e11',
  kind: 'document',
  variantId: null,
  richtext: headingField,
} as const

const content: ContentLayout = {
  blocks: [
    {
      id: 7,
      rect: { x: 160, y: 100, width: 320, height: 40 },
      firstLine: 24,
      isEmpty: true,
      isRightToLeft: true,
    },
    {
      id: 4,
      rect: { x: 160, y: 156, width: 320, height: 120 },
      firstLine: 120,
      isEmpty: false,
      isRightToLeft: false,
    },
  ],
  tables: [
    {
      id: 4,
      visible: { left: 160, right: 480, bottom: 276 },
      columns: [160, 320, 480],
      rows: [156, 196, 236, 276],
      joinedRows: [],
      joinedColumns: [1],
      headerRow: true,
      headerColumn: false,
      emptyRows: 1,
      emptyColumns: 0,
      selection: {
        row: 0,
        column: 0,
        rows: 1,
        columns: 2,
        isCells: true,
        canMerge: true,
        canSplit: false,
      },
    },
  ],
  caretBlock: 1,
  asset: { x: 160, y: 156, width: 320, height: 96 },
}

const EVENTS: Events = {
  'route.opened': route,
  'document.status': {
    status: 'open',
    target: {
      treeRowId: 'c9a1f0de-2b7e-4c55-9e1a-0f6b8d2c4e11',
      kind: 'document',
      documentId: DOCUMENT_ID,
      variantId: 'e4b2c6d8-1a3f-4e5b-8c7d-9f0a1b2c3d4e',
    },
    removed: false,
    connection: 'connected',
    sync: 'synced',
    history,
  },
  'frames.layout': {
    frames: [
      {
        frameId: 'page-1',
        role: 'primary',
        viewport: 'desktop',
        rect: { x: 0, y: 0, width: 1024, height: 2140 },
        ready: true,
      },
      {
        frameId: 'page-2',
        role: 'secondary',
        viewport: 'mobile',
        rect: { x: 1144, y: 0, width: 375, height: 3310 },
        ready: false,
      },
    ],
    world: { x: -50000, y: -50000, width: 100000, height: 100000 },
  },
  overlay: {
    hover: footerRects,
    selection: [{ ...heroNode, isSymbol: false }],
    remote: [
      {
        ...heroNode,
        fieldPath: 'title',
        rects: [
          {
            frameId: 'page-1',
            rect: { x: 160, y: 100, width: 320, height: 40 },
          },
        ],
        user: {
          name: remoteUser.name,
          color: remoteUser.color,
          kind: 'agent',
          via: 'Claude',
        },
        parallel: false,
      },
    ],
    textFields: [
      {
        ...heading,
        frameId: 'page-1',
        rect: { x: 160, y: 100, width: 320, height: 40 },
        press: 'ready',
      },
    ],
    richtext: {
      ...heading,
      frameId: 'page-1',
      field: { x: 160, y: 100, width: 320, height: 40 },
      selection: { x: 212, y: 104, width: 64, height: 32 },
      content,
      empty: false,
      focused: true,
    },
  },
  'selection.changed': { nodeIds: ['hero'] },
  'selection.node': {
    node: {
      nodeId: 'slider',
      parentId: 'hero',
      actions: [
        {
          id: 'next',
          label: 'Next slide',
          icon: {
            svg: '<svg viewBox="0 0 16 16"><path d="M6 4l4 4-4 4"/></svg>',
          },
          disabled: false,
        },
        { id: 'reset', label: 'Reset title', icon: null, disabled: true },
      ],
      knobs: [
        {
          key: 'paddingTop:top:inside',
          side: 'top',
          placement: 'inside',
          label: 'Padding top',
          min: 0,
          max: 240,
          step: 4,
          value: 72,
          text: 'Padding top: 72px',
        },
      ],
      insertsAfter: true,
    },
  },
  'outline.snapshot': {
    rows: [
      {
        id: 'hero',
        parentId: 'root',
        kind: 'component',
        symbolId: null,
        labelKey: { kind: 'text', text: 'Hero' },
        order: 0,
        canHaveChildren: true,
        label: 'Hero',
        icon: 'Hero',
      },
      {
        id: 'hero:actions',
        parentId: 'hero',
        kind: 'slot',
        symbolId: null,
        labelKey: { kind: 'slot', slotName: 'actions' },
        order: 0,
        canHaveChildren: true,
        label: 'actions slot',
        icon: 'slot',
      },
      {
        id: 'footer',
        parentId: 'root',
        kind: 'component',
        symbolId: 'sym_footer',
        labelKey: { kind: 'symbol' },
        order: 1,
        canHaveChildren: false,
        label: 'Symbol',
        icon: 'component:symbol',
      },
    ],
  },
  'outline.icons': {
    icons: {
      Hero: {
        svg: '<svg viewBox="0 0 16 16"><rect width="16" height="16"/></svg>',
      },
    },
  },
  'outline.reveal': { nodeId: 'hero' },
  'inspector.value': {
    target: { kind: 'node', nodeId: 'hero' },
    value: {
      title: 'Welcome',
      body: { type: 'doc', $rt: true, text: 'Welcome to the hotel' },
      layout: { columns: 2, inverted: false },
    },
    pending: false,
    updateSeq: 7,
  },
  'inspector.external': {
    nodeId: 'hero',
    inScope: true,
    fields: [
      { path: ['product'], status: 'resolved' },
      { path: ['related', 0, 'product'], status: 'loading' },
      { path: ['weather'], status: 'error', error: 'The service timed out' },
    ],
    stale: [['product']],
    items: [{ path: ['related', 0], id: 'item-1' }],
  },
  'inspector.invalidated': {},
  'colors.changed': {
    values: ['var(--brand)'],
    colors: ['rgb(129, 140, 248)'],
  },
  'symbol.open': { symbolId: DOCUMENT_ID },
  'symbols.live': { symbolIds: [DOCUMENT_ID, 'sym_footer'] },
  'site.changed': { revision: 'v1:4f2a', locale: 'de' },
  'richtext.activated': {
    field: { kind: 'document', ...headingField },
    layout: [
      { kind: 'tags', values: ['paragraph', 'h1', 'h2', 'h3'] },
      { kind: 'separator' },
      { kind: 'tool', tool: 'bold' },
      { kind: 'tool', tool: 'italic' },
      { kind: 'tool', tool: 'link' },
      { kind: 'separator' },
      { kind: 'align', items: ['alignLeft', 'alignCenter'] },
      { kind: 'separator' },
      { kind: 'list', items: ['bulletList'] },
      { kind: 'tool', tool: 'editImage' },
      { kind: 'tool', tool: 'assetCaption' },
    ],
    state: toolbarState,
    inserts: ['image', 'video', 'table', 'paragraph', 'heading1'],
    cellColors: [
      { label: 'Brand', value: 'var(--brand)', swatch: 'rgb(79, 70, 229)' },
      { label: 'None', value: 'var(--missing)', swatch: null },
    ],
    assets: {
      accept: ['image', 'video', 'other'],
      imageEdit: true,
      caption: true,
      overrideKeys: ['credit', 'license.name'],
    },
  },
  'richtext.state': {
    state: {
      ...toolbarState,
      tools: { ...toolbarState.tools, bold: { active: false, enabled: false } },
      asset: placement,
    },
  },
  'richtext.layout': { content },
  'richtext.scrolled': { offset: { x: 0, y: 240 } },
  'richtext.deactivated': { field: { kind: 'value', ...postBody } },
  'richtext.valueChanged': { seq: 3, value: bodyValue },
  'presence.users': {
    users: [
      {
        ...remoteUser,
        editing: [
          { nodeId: 'heading', fieldPath: 'title' },
          { nodeId: 'hero', fieldPath: null, kind: 'agent', via: 'Claude' },
        ],
      },
    ],
  },
  'presence.pointers': {
    pointers: [
      {
        clientId: remoteUser.clientId,
        name: remoteUser.name,
        color: remoteUser.color,
        point: { x: 412.5, y: 286 },
      },
    ],
  },
  'preview.state': {
    settings: {
      document: {
        documentId: DOCUMENT_ID,
        variantId: VARIANT_ID,
        variantName: 'Winter sale',
        variants: [
          { id: DOCUMENT_ID, name: 'Default' },
          { id: VARIANT_ID, name: 'Winter sale' },
        ],
      },
      selection: { mode: 'variant', variant: VARIANT_ID },
      otherPins: false,
    },
    ended: false,
  },
  'camera.show': { camera, generation: 7, sharp: true, backdropFilters: true },
  'frames.move': {
    frameId: 'page-2',
    origin: { x: 1180, y: 40 },
    generation: 12,
  },
  'frames.resize': { frameId: 'page-1', width: 1180, generation: 13 },
  'pointer.hover': { enabled: false, inside: true },
  'selection.set': { nodeIds: ['hero', 'footer'] },
  'selection.hover': { nodeId: null },
  'knob.begin': { nodeId: 'hero', key: 'paddingTop:top:inside' },
  'knob.set': { nodeId: 'hero', key: 'paddingTop:top:inside', value: 80 },
  'knob.step': { nodeId: 'hero', key: 'paddingTop:top:inside', steps: -10 },
  'knob.end': { cancel: false },
  'inspector.watch': { target: { kind: 'document' } },
  'inspector.unwatch': { target: { kind: 'node', nodeId: 'n1' } },
  'richtext.deactivate': {},
}

const EXCHANGES: Exchanges = {
  hello: [
    {
      ...peer,
      surface: 'canvas',
      presets: [
        { viewport: 'desktop', width: 1024, height: 768 },
        { viewport: 'tablet', width: 768, height: 1024 },
        { viewport: 'mobile', width: 375, height: 812 },
      ],
      locales: ['en', 'de'],
    },
    configure,
  ],
  configure: [{ ...configure, input: 'pointer', readOnly: true }, {}],
  'history.undo': [{}, { ran: true }],
  'history.redo': [{}, { ran: false }],
  'camera.fit': [{ view }, { camera }],
  'camera.reveal': [{ nodeId: 'hero', camera, view }, { camera: null }],
  'selection.at': [
    { point: { x: 240, y: 132 }, extend: false },
    { nodeIds: ['hero'] },
  ],
  'node.at': [
    { point: { x: 240, y: 132 } },
    {
      node: {
        nodeId: 'hero',
        label: 'Hero',
        rects: [
          { frameId: 'page-1', rect: { x: 0, y: 0, width: 1024, height: 480 } },
        ],
        isSymbol: false,
      },
      editsText: true,
    },
  ],
  'node.remove': [{ nodeIds: ['hero'] }, { nextNodeId: 'footer' }],
  'node.duplicate': [{ nodeIds: ['hero'] }, { nodeIds: ['hero-copy'] }],
  'node.move': [{ nodeIds: ['footer'], target }, {}],
  'node.moveBy': [{ nodeIds: ['footer'], offset: -1 }, { ran: true }],
  'node.dropTargets': [
    { nodeIds: ['footer'] },
    {
      targets: [
        { targetId: 'hero', position: 'before' },
        { targetId: 'hero:actions', position: 'inside' },
      ],
    },
  ],
  'node.dropTarget': [
    { nodeIds: ['footer'], point: { x: 240, y: 132 } },
    {
      drop: {
        target,
        frameId: 'page-1',
        rect: { x: 0, y: 0, width: 1024, height: 480 },
        direction: 'vertical',
      },
    },
  ],
  'node.insert': [
    { content: { kind: 'component', type: 'Teaser' }, target },
    { nodeId: 'teaser' },
  ],
  'node.insertTargets': [
    { content: { kind: 'symbol', symbolId: 'sym_footer', name: 'Footer' } },
    {
      targets: [
        { targetId: 'root', position: 'inside' },
        { targetId: 'hero', position: 'after' },
      ],
    },
  ],
  'node.insertTarget': [
    {
      content: { kind: 'component', type: 'Teaser' },
      point: { x: 240, y: 900 },
    },
    {
      drop: {
        target: { targetId: 'footer', position: 'after' },
        frameId: 'page-1',
        rect: { x: 0, y: 480, width: 1024, height: 120 },
        direction: 'vertical',
      },
    },
  ],
  'node.insertOptions': [
    { target: null },
    {
      options: [
        {
          type: 'Teaser',
          label: 'Teaser',
          category: 'Content',
          icon: {
            svg: '<svg viewBox="0 0 16 16"><path d="M2 4h12v8H2z"/></svg>',
          },
          disabled: false,
        },
        {
          type: 'Slide',
          label: 'Slide',
          category: null,
          icon: null,
          disabled: true,
        },
      ],
    },
  ],
  'node.copy': [
    { nodeId: 'hero' },
    { clip: { label: 'Hero', count: 3, snapshot: 'AQLmA4CkAQ==' } },
  ],
  'node.paste': [
    { snapshot: 'AQLmA4CkAQ==', nodeId: 'hero' },
    { nodeId: 'hero-pasted' },
  ],
  'node.commands': [
    { nodeIds: ['hero'], snapshot: 'AQLmA4CkAQ==' },
    {
      moveUp: false,
      moveDown: true,
      paste: true,
      parentId: null,
      insert: [
        {
          target: { targetId: 'hero', position: 'before' },
          slot: null,
          disabled: false,
        },
        { target, slot: null, disabled: false },
        {
          target: { targetId: 'hero:actions', position: 'inside' },
          slot: 'Actions',
          disabled: true,
        },
      ],
      symbolId: null,
      createsSymbol: true,
      unlinksSymbol: false,
    },
  ],
  'node.runAction': [{ nodeId: 'slider', actionId: 'next' }, { ran: true }],
  'outline.rename': [{ nodeId: 'hero', name: 'Landing hero' }, {}],
  'inspector.describe': [
    { target: { kind: 'node', nodeId: 'hero' } },
    {
      form: {
        type: 'Hero',
        title: 'Hero',
        jsonSchema: {
          type: 'object',
          properties: { title: { type: 'string', minLength: 1 } },
        },
        uiSchema: {
          variant: { 'ui:enumNames': [{ svg: '<svg/>' }, 'Narrow'] },
        },
        value: { title: 'Welcome' },
      },
      symbol: null,
      locale: 'en',
      external: {
        nodeId: 'hero',
        inScope: true,
        fields: [{ path: ['product'], status: 'resolved' }],
        stale: [],
        items: [],
      },
    },
  ],
  'inspector.validate': [
    { target: { kind: 'document' }, value: { title: '' } },
    { issues: [issue] },
  ],
  'inspector.update': [
    {
      target: { kind: 'node', nodeId: 'hero' },
      value: { title: '' },
      path: ['title'],
      seq: 7,
    },
    {
      issues: [
        {
          ...issue,
          path: ['cta', 'href'],
          branch: {
            unionPath: ['cta'],
            branchIndex: 1,
            branchLabel: 'External',
          },
        },
      ],
      pending: true,
    },
  ],
  'lookup.search': [
    { lookup: 'categories', mode: 'tree', query: 'he', limit: 20 },
    { options: [helpOption] },
  ],
  'lookup.resolve': [
    { lookup: 'categories', mode: 'tree', values: ['help'] },
    { options: [{ ...helpOption, parent: 'support' }] },
  ],
  'richtext.activate': [
    {
      field: headingField,
      initialSelection: { x: 212, y: 120 },
    },
    { ran: true },
  ],
  'richtext.command': [
    {
      command: {
        type: 'link',
        value: {
          kind: 'asset',
          asset: { $asset: true, id: ASSET_ID, kind: 'image' },
          download: true,
          target: '_blank',
        },
      },
    },
    { ran: true },
  ],
  'richtext.selectLink': [
    {},
    { rect: { x: 212, y: 104, width: 64, height: 32 } },
  ],
  'session.renew': [{ reason: 'graphql' }, { renewed: true }],
  'route.open': [route, {}],
  'richtext.table': [
    {
      table: 4,
      command: { type: 'moveLines', axis: 'row', from: 0, to: 1, target: 3 },
    },
    { ran: true },
  ],
  'richtext.insertBlock': [
    {
      at: { beside: 4, isAfter: true },
      block: { kind: 'table', rows: 3, columns: 2, header: true },
    },
    { ran: true },
  ],
  'richtext.previewColumn': [
    { table: 4, resize: { column: 0, width: 180 } },
    { ran: true },
  ],
  'richtext.editAsset': [
    {
      id: ASSET_ID,
      changes: {
        alt: null,
        caption: 'Harbour',
        priority: true,
        image: { crop: { x: 0, y: 0.25, width: 1, height: 0.5 } },
      },
      metadata: { credit: 'Grace', 'license.name': null },
    },
    { ran: true },
  ],
  'richtext.assetCaption': [{ shown: true }, { ran: false }],
  'inspector.discard': [{ target: { kind: 'document' } }, {}],
  'inspector.refreshExternal': [
    { nodeId: 'hero', path: ['related', 0, 'product'] },
    {},
  ],
  'colors.resolve': [
    { values: ['var(--brand)', 'oklch(70% 0.1 200)', 'currentColor'] },
    { colors: ['rgb(79, 70, 229)', 'rgb(64, 177, 183)', null] },
  ],
  'site.describe': [
    {},
    {
      revision: 'v1:4f2a',
      locale: 'de',
      collections: [
        {
          name: 'categories',
          label: 'Kategorien',
          icon: { svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' },
          titleField: 'title',
          slugField: 'slug',
          parentField: 'parent',
          publishable: false,
          publicRead: true,
          sortable: true,
          previewable: false,
          fields: [
            {
              key: 'title',
              label: 'Titel',
              kind: 'text',
              multiple: false,
              indexed: false,
              sortable: false,
              unique: false,
            },
            {
              key: 'parent',
              label: 'Übergeordnet',
              kind: 'item',
              multiple: false,
              indexed: true,
              sortable: false,
              unique: false,
              collection: 'categories',
            },
            {
              key: 'tone',
              label: 'Ton',
              kind: 'text',
              multiple: false,
              indexed: true,
              sortable: true,
              unique: false,
              options: [
                { value: 'calm', label: 'Ruhig' },
                { value: 'bold', label: 'Kräftig' },
              ],
            },
            {
              key: 'since',
              label: 'Seit',
              kind: 'time',
              multiple: false,
              indexed: true,
              sortable: true,
              unique: false,
              time: 'date',
            },
          ],
          sortKeys: [
            'parent',
            'tone',
            'since',
            '$id',
            '$createdAt',
            '$updatedAt',
            '$order',
            '$tree',
          ],
          filterKeys: [
            '$id',
            '$createdAt',
            '$updatedAt',
            '$within',
            '$notWithin',
            '$slugPath',
          ],
          upsertKeys: [],
          deletesSubtree: true,
          removedOnDelete: [{ collection: 'posts', field: 'category' }],
        },
      ],
      documentTypes: [
        {
          type: 'article',
          label: 'Artikel',
          icon: { svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' },
          fields: ['title', 'teaser'],
        },
        { type: 'landing', label: 'Landingpage', icon: null, fields: [] },
      ],
      assetMetadata: true,
      preview: true,
    },
  ],
  'site.preview': [
    {
      target: { kind: 'item', collection: 'posts', itemId: ITEM_ID },
      live: false,
    },
    { href: 'https://site.test/blog/launch' },
  ],
  'site.endPreview': [{}, {}],
  'components.render': [
    {
      types: ['Teaser', 'Slide'],
      tile: { width: 148, height: 111 },
      columns: 4,
      viewport: 'tablet',
      colorScheme: 'dark',
      limit: 1500,
    },
    { late: ['Slide'] },
  ],
  'components.clear': [{}, {}],
  'forms.describe': [
    { schema: { kind: 'documentType', type: 'article' } },
    {
      form: {
        jsonSchema: {
          type: 'object',
          properties: { title: { type: 'string', minLength: 1 } },
        },
        uiSchema: { title: { 'ui:title': 'Titel' } },
      },
      locale: 'de',
    },
  ],
  'forms.defaults': [
    { schema: { kind: 'documentType', type: 'article' }, value: null },
    { value: { title: '', featured: false } },
  ],
  'forms.parse': [
    {
      schema: { kind: 'collection', collection: 'posts' },
      value: { title: '' },
    },
    { issues: [{ ...issue, path: ['title'] }], data: null },
  ],
  'csv.read': [
    {
      collection: 'posts',
      text: '$id,title,featured\r\nx,Launch,yes\r\n"Hal',
      reading: null,
      last: false,
    },
    {
      items: [{ row: 1, data: { title: 'Launch', featured: true } }],
      invalid: [],
      rest: '"Hal',
      reading: {
        columns: ['$id', 'title', 'featured'],
        delimiter: ',',
        row: 1,
      },
      unknownColumns: [],
    },
  ],
  'csv.write': [
    {
      collection: 'posts',
      items: [
        {
          id: ITEM_ID,
          createdAt: '2026-10-01T00:00:00Z',
          updatedAt: '2026-10-02T00:00:00Z',
          data: { title: 'Launch', featured: true },
        },
      ],
      header: true,
      richtext: 'json',
    },
    {
      text: `$id,$createdAt,$updatedAt,title,featured\r\n${ITEM_ID},2026-10-01T00:00:00Z,2026-10-02T00:00:00Z,Launch,true\r\n`,
    },
  ],
  'richtext.load': [
    { seq: 3, field: postBody, value: bodyValue, readOnly: false },
    {},
  ],
  'richtext.flush': [{}, {}],
  'richtext.unload': [{ seq: 3 }, {}],
  'preview.apply': [
    { selection: { mode: 'date', at: '2026-12-24T18:00:00+01:00' } },
    {},
  ],
  'symbol.extract': [
    { nodeId: 'hero' },
    { symbolId: 'sym_hero', content: 'AQLmA4CkAQ==' },
  ],
  'symbol.place': [
    {
      nodeId: 'hero',
      symbolId: 'sym_hero',
      name: 'Landing hero',
      content: 'AQLmA4CkAQ==',
    },
    { nodeId: 'hero-symbol' },
  ],
  'symbol.unlink': [{ nodeId: 'hero-symbol' }, { nodeIds: ['hero', 'quote'] }],
}

function failureOf(raw: object) {
  const read = readMessage(nativeMessages, raw)
  if (read.ok) throw new Error('A golden error fixture must fail')
  return read.failure
}

const ERRORS = {
  'error.invalid_payload': failureOf({
    kind: 'request',
    type: 'node.remove',
    id: 'req-1',
    payload: {},
  }),
  'error.unknown_type': failureOf({
    kind: 'event',
    type: 'canvas.spin',
    payload: {},
  }),
}

function eventFixtures() {
  return Object.entries(EVENTS).map(([type, payload]) => [
    `${type}.event`,
    { kind: 'event', type, payload },
  ])
}

function exchangeFixtures() {
  return Object.entries(EXCHANGES).flatMap(
    ([type, [payload, result]], index) => {
      const request = { kind: 'request', type, id: `req-${index + 1}`, payload }
      return [
        [`${type}.request`, request],
        [`${type}.reply`, replyTo(request, result)],
      ]
    },
  )
}

/** One golden envelope per event, request and reply type, plus errors, keyed by fixture name. */
export function goldenFixtures(): Record<string, object> {
  return Object.fromEntries([
    ...eventFixtures(),
    ...exchangeFixtures(),
    ...Object.entries(ERRORS),
  ])
}
