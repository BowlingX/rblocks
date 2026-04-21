import type * as Y from 'yjs'

import { createPageDocument } from '@rblocks/core/cms'

import { schemaRegistry } from './registry'

/** Helper to create a simple ProseMirror document with a single paragraph */
function richText(text: string) {
  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text }],
      },
    ],
  }
}

function inlineText(text: string) {
  return {
    type: 'doc',
    content: [
      {
        type: 'inlineSpan',
        content: [{ type: 'text', text }],
      },
    ],
  }
}

/** Helper to create a ProseMirror document with a heading */
function heading(text: string, level = 1) {
  return {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level },
        content: [{ type: 'text', text }],
      },
    ],
  }
}

/** Helper to create a rich prose document with various elements for testing */
function proseContent() {
  return {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 1 },
        content: [{ type: 'text', text: 'The Art of Building Great Software' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Building software is both an art and a science. It requires a deep understanding of user needs, technical constraints, and the discipline to iterate towards excellence.',
          },
        ],
      },
      {
        type: 'image',
        attrs: {
          src: 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=800&q=80',
          alt: 'Code on a computer screen representing software development',
        },
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Understanding the Problem' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Before writing a single line of code, great engineers spend time understanding the problem they are solving. This means talking to users, analyzing data, and questioning assumptions.',
          },
        ],
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'The best solutions often come from ' },
          {
            type: 'text',
            marks: [{ type: 'bold' }],
            text: 'reframing the problem',
          },
          {
            type: 'text',
            text: ' rather than optimizing the obvious approach. Sometimes the most elegant solution is to ',
          },
          { type: 'text', marks: [{ type: 'italic' }], text: 'remove' },
          { type: 'text', text: ' complexity rather than add it.' },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 3 },
        content: [{ type: 'text', text: 'Key Principles' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'There are several principles that guide effective software development:',
          },
        ],
      },
      {
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    marks: [{ type: 'bold' }],
                    text: 'Simplicity',
                  },
                  {
                    type: 'text',
                    text: ' — Keep things as simple as possible, but no simpler.',
                  },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    marks: [{ type: 'bold' }],
                    text: 'Iteration',
                  },
                  {
                    type: 'text',
                    text: ' — Ship early, learn fast, and improve continuously.',
                  },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  { type: 'text', marks: [{ type: 'bold' }], text: 'Empathy' },
                  {
                    type: 'text',
                    text: ' — Always consider the human on the other side.',
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'blockquote',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Perfection is achieved, not when there is nothing more to add, but when there is nothing left to take away.',
              },
            ],
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                marks: [{ type: 'italic' }],
                text: '— Antoine de Saint-Exupéry',
              },
            ],
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'The Implementation Phase' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Once the problem is well understood, implementation becomes a process of translating ideas into working code. This is where craft meets creativity.',
          },
        ],
      },
      {
        type: 'orderedList',
        content: [
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  { type: 'text', text: 'Start with the core functionality' },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  { type: 'text', text: 'Add tests to validate behavior' },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: 'Refactor for clarity and maintainability',
                  },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: 'Document the decisions and trade-offs',
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Remember: code is read far more often than it is written. Optimize for readability and future maintainers will thank you.',
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Code Quality and Craftsmanship' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Quality is not an accident; it is the result of intelligent effort. Writing clean code requires discipline and attention to detail at every level.',
          },
        ],
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Clean code should read like ' },
          {
            type: 'text',
            marks: [{ type: 'bold' }],
            text: 'well-written prose',
          },
          {
            type: 'text',
            text: '. Variable names should reveal intent, functions should do one thing well, and the overall structure should guide the reader through the logic naturally.',
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 3 },
        content: [{ type: 'text', text: 'The Boy Scout Rule' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Always leave the codebase cleaner than you found it. Small improvements compound over time into significant quality gains.',
          },
        ],
      },
      {
        type: 'blockquote',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Any fool can write code that a computer can understand. Good programmers write code that humans can understand.',
              },
            ],
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                marks: [{ type: 'italic' }],
                text: '— Martin Fowler',
              },
            ],
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Testing Strategies' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Tests are not just about catching bugs—they are living documentation of how your code should behave. A comprehensive test suite gives you the confidence to refactor and evolve your codebase.',
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 3 },
        content: [{ type: 'text', text: 'The Testing Pyramid' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'A healthy test suite follows the testing pyramid:',
          },
        ],
      },
      {
        type: 'orderedList',
        content: [
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    marks: [{ type: 'bold' }],
                    text: 'Unit tests',
                  },
                  {
                    type: 'text',
                    text: ' form the base — fast, focused, and numerous',
                  },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    marks: [{ type: 'bold' }],
                    text: 'Integration tests',
                  },
                  {
                    type: 'text',
                    text: ' verify components work together correctly',
                  },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    marks: [{ type: 'bold' }],
                    text: 'End-to-end tests',
                  },
                  {
                    type: 'text',
                    text: ' validate critical user journeys',
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Write tests that are ' },
          { type: 'text', marks: [{ type: 'italic' }], text: 'deterministic' },
          { type: 'text', text: ', ' },
          { type: 'text', marks: [{ type: 'italic' }], text: 'independent' },
          { type: 'text', text: ', and ' },
          { type: 'text', marks: [{ type: 'italic' }], text: 'fast' },
          {
            type: 'text',
            text: '. Flaky tests erode trust and slow down development.',
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Collaboration and Communication' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Software is a team sport. The best technical solutions mean nothing if the team cannot work together effectively.',
          },
        ],
      },
      {
        type: 'image',
        attrs: {
          src: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&q=80',
          alt: 'Team collaborating around a whiteboard',
        },
      },
      {
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    marks: [{ type: 'bold' }],
                    text: 'Code reviews',
                  },
                  {
                    type: 'text',
                    text: ' — Share knowledge and catch issues early',
                  },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    marks: [{ type: 'bold' }],
                    text: 'Documentation',
                  },
                  {
                    type: 'text',
                    text: ' — Write for your future self and teammates',
                  },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    marks: [{ type: 'bold' }],
                    text: 'Pair programming',
                  },
                  {
                    type: 'text',
                    text: ' — Two minds often find better solutions than one',
                  },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    marks: [{ type: 'bold' }],
                    text: 'Retrospectives',
                  },
                  {
                    type: 'text',
                    text: ' — Continuously improve your process',
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Performance Considerations' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Premature optimization is the root of all evil, but that does not mean we should ignore performance entirely. The key is to measure first, then optimize where it matters.',
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 3 },
        content: [{ type: 'text', text: 'When to Optimize' }],
      },
      {
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: 'When you have measurable evidence of a problem',
                  },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: 'When the optimization does not sacrifice readability',
                  },
                ],
              },
            ],
          },
          {
            type: 'listItem',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: 'When the performance gain justifies the complexity cost',
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'blockquote',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Make it work, make it right, make it fast — in that order.',
              },
            ],
          },
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                marks: [{ type: 'italic' }],
                text: '— Kent Beck',
              },
            ],
          },
        ],
      },
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'Conclusion' }],
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Building great software is a journey, not a destination. It requires continuous learning, deliberate practice, and a commitment to excellence. The principles outlined here are not rules to be followed blindly, but guidelines to inform your judgment.',
          },
        ],
      },
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'In the end, the best software is ' },
          {
            type: 'text',
            marks: [{ type: 'bold' }],
            text: 'software that solves real problems for real people',
          },
          {
            type: 'text',
            text: '. Keep that north star in sight, and the technical details will fall into place.',
          },
        ],
      },
    ],
  }
}

export function createExampleDocument(ydoc?: Y.Doc | null) {
  if (!ydoc) {
    return {}
  }

  // Only create example when not initialized yet
  if (ydoc.getMap('structure').has('root')) {
    const doc = createPageDocument({ ydoc, registry: schemaRegistry })
    return { ydoc, doc }
  }

  const doc = createPageDocument({ ydoc, registry: schemaRegistry })

  // ==========================================================================
  // Hero Section
  // ==========================================================================
  doc.addNode('root', 'banner', {
    text: richText('New: Introducing real-time collaboration for teams'),
    backgroundColor: 'var(--banner-bg-accent, #7c3aed)',
    textColor: 'var(--banner-text-light, #ffffff)',
  })

  doc.addNode('root', 'hero', {
    headline: heading('Build beautiful pages with collaborative editing'),
    subheadline: richText(
      'A powerful visual editor that lets your team create stunning landing pages together in real-time. No coding required.',
    ),
    primaryButtonText: inlineText('Get Started Free'),
    secondaryButtonText: 'Watch Demo',
    imageUrl:
      'https://images.unsplash.com/photo-1551434678-e076c223a692?w=800&q=80',
    imageAlt: 'Team collaborating on a project',
  })

  // ==========================================================================
  // Article Section (for testing richtext with various elements)
  // ==========================================================================
  doc.addNode('root', 'article', {
    content: proseContent(),
  })

  // ==========================================================================
  // Features Section
  // ==========================================================================
  doc.addNode('root', 'features', {
    eyebrow: 'Everything you need',
    title: heading('Powerful features for modern teams', 2),
    description: richText(
      'Our platform provides all the tools you need to create, collaborate, and publish beautiful content.',
    ),
    features: [
      {
        icon: 'bolt',
        title: richText('Lightning Fast'),
        description:
          'Built for speed with real-time collaboration. Changes sync instantly across all connected users.',
      },
      {
        icon: 'sparkles',
        title: richText('AI Powered'),
        description:
          'Smart suggestions and auto-completion help you write better content faster than ever before.',
      },
      {
        icon: 'shield',
        title: richText('Enterprise Security'),
        description:
          'Bank-grade encryption and compliance certifications keep your data safe and secure.',
      },
    ],
  })

  // ==========================================================================
  // Section with Two-Column Layout
  // ==========================================================================
  const sectionId = doc.addNode('root', 'section', {
    background: 'gray',
    padding: 'large',
    maxWidth: 'wide',
  })

  // Add a two-column layout inside the section
  const twoColId = doc.addNode(`${sectionId}:children`, 'twoColumns', {
    gap: 'large',
    leftWidth: '1/2',
    verticalAlign: 'center',
    reverseOnMobile: true,
  })

  // Add image to the left column
  doc.addNode(`${twoColId}:left`, 'imageSection', {
    imageUrl:
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&q=80',
    alt: 'Team working together',
    caption: richText('Teams around the world trust our platform'),
    fullWidth: false,
  })

  // Add stats to the right column
  doc.addNode(`${twoColId}:right`, 'stats', {
    eyebrow: 'Trusted by thousands',
    title: heading('Used by teams worldwide', 2),
    description: richText(
      'From startups to Fortune 500 companies, teams rely on our platform to build their digital presence.',
    ),
    stats: [
      { value: '10K+', label: 'Active users' },
      { value: '99.9%', label: 'Uptime SLA' },
      { value: '150+', label: 'Countries' },
      { value: '24/7', label: 'Support' },
    ],
  })

  // ==========================================================================
  // Testimonial Section
  // ==========================================================================
  doc.addNode('root', 'testimonial', {
    quote: richText(
      "This editor has transformed how our team creates content. The real-time collaboration features are incredible, and the visual editing experience is unmatched. We've cut our page creation time in half.",
    ),
    authorName: 'Sarah Chen',
    authorRole: 'Head of Marketing at TechCorp',
    authorImage:
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=128&h=128&fit=facearea&facepad=2&q=80',
    companyLogo:
      'https://tailwindui.com/plus-assets/img/logos/tuple-logo-gray-900.svg',
  })

  // ==========================================================================
  // More Features Section
  // ==========================================================================
  doc.addNode('root', 'features', {
    eyebrow: 'Built for scale',
    title: heading('Everything else you need', 2),
    description: richText(
      'Additional capabilities that make your workflow even more powerful.',
    ),
    features: [
      {
        icon: 'globe',
        title: richText('Global CDN'),
        description:
          'Your content is delivered from edge locations worldwide for the fastest possible experience.',
      },
      {
        icon: 'chart',
        title: richText('Advanced Analytics'),
        description:
          'Understand how your content performs with detailed analytics and conversion tracking.',
      },
      {
        icon: 'heart',
        title: richText('Made with Love'),
        description:
          'Crafted by a passionate team dedicated to making content creation delightful.',
      },
    ],
  })

  doc.addNode('root', 'showcase', {
    heading: heading('Content Showcase', 2),
    items: [
      {
        variant: 'text',
        title: 'Did you know?',
        body: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'Our editor supports real-time collaborative editing with conflict-free replicated data types (CRDTs).',
                },
              ],
            },
          ],
        },
        style: 'info',
      },
      {
        variant: 'image',
        src: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&q=80',
        alt: 'Code editor showing syntax highlighted code',
        caption: 'Build with modern tools',
      },
      {
        variant: 'video',
        url: 'https://www.w3schools.com/html/mov_bbb.mp4',
        poster:
          'https://images.unsplash.com/photo-1536240478700-b869070f9279?w=800&q=80',
        autoplay: false,
      },
    ],
  })

  doc.addNode('root', 'contentBlock', {
    heading: 'Mixed Content Blocks',
    blocks: [
      {
        text: 'Welcome to our curated collection of products and media.',
        style: 'highlight',
      },
      {
        image: {
          url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&q=80',
        },
        caption: 'Our development process in action',
      },
      {
        product: { productId: 'prod-002' },
      },
      {
        text: 'Each block above demonstrates a different union branch — text, image (external), and product (external).',
        style: 'muted',
      },
      {
        image: {
          url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=600&q=80',
        },
        caption: null,
      },
      {
        product: { productId: 'prod-003' },
      },
    ],
  })

  doc.addNode('root', 'promo', {
    heading: 'Limited Time Offer',
    content: {
      kind: 'text',
      text: 'Get 30% off all plans this month. Use code SAVE30 at checkout.',
      linkUrl: '/pricing',
      linkLabel: 'View Pricing',
    },
  })

  doc.addNode('root', 'promo', {
    heading: 'Featured Product',
    content: {
      kind: 'product',
      product: { productId: 'prod-001' },
    },
  })

  doc.addNode('root', 'productList', {
    title: 'Featured Products',
    products: [
      { product: { productId: 'prod-001' } },
      { product: { productId: 'prod-002' } },
      { product: { productId: 'prod-003' } },
      { product: { productId: 'prod-004' } },
    ],
  })

  doc.addNode('root', 'mediaPage', {
    title: 'Nature Photography',
    cover: {
      url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=600&q=80',
    },
    info: {
      clock: { timezone: 'Europe/Berlin' },
    },
    gallery: [
      {
        image: {
          url: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=600&q=80',
        },
      },
      {
        image: {
          url: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=600&q=80',
        },
      },
    ],
  })

  doc.addNode('root', 'weather', {
    weather: { city: 'Berlin' },
  })

  doc.addNode('root', 'cta', {
    title: heading('Ready to get started?', 2),
    description: richText(
      'Join thousands of teams already using our platform to build amazing experiences.',
    ),
    primaryButtonText: 'Start Free Trial',
    secondaryButtonText: 'Contact Sales',
  })

  return { ydoc, doc }
}
