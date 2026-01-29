import type * as Y from 'yjs';
import type { ProseMirrorNode } from '@/lib/schema/cms';
import { createPageDocument } from './document';
import { schemaRegistry } from './registry';

/** Helper to create a simple ProseMirror document with a single paragraph */
function richText(text: string): ProseMirrorNode {
  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text }],
      },
    ],
  };
}

function inlineText(text: string): ProseMirrorNode {
  return {
    type: 'doc',
    content: [
      {
        type: 'inlineSpan',
        content: [{ type: 'text', text }],
      },
    ],
  };
}

/** Helper to create a ProseMirror document with a heading */
function heading(text: string, level = 1): ProseMirrorNode {
  return {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level },
        content: [{ type: 'text', text }],
      },
    ],
  };
}

export function createExampleDocument(ydoc?: Y.Doc | null) {
  if (!ydoc) {
    return {};
  }

  // Only create example when not initialized yet
  if (ydoc.getMap('structure').has('root')) {
    const doc = createPageDocument({ ydoc, registry: schemaRegistry });
    return { ydoc, doc };
  }

  const doc = createPageDocument({ ydoc, registry: schemaRegistry });

  // ==========================================================================
  // Hero Section
  // ==========================================================================
  doc.addNode('root', 'hero', {
    headline: heading('Build beautiful pages with collaborative editing'),
    subheadline: richText(
      'A powerful visual editor that lets your team create stunning landing pages together in real-time. No coding required.',
    ),
    primaryButtonText: inlineText('Get Started Free'),
    secondaryButtonText: 'Watch Demo',
    imageUrl:
      'https://images.unsplash.com/photo-1551434678-e076c223a692?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80',
    imageAlt: 'Team collaborating on a project',
  });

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
  });

  // ==========================================================================
  // Section with Two-Column Layout
  // ==========================================================================
  const sectionId = doc.addNode('root', 'section', {
    background: 'gray',
    padding: 'large',
    maxWidth: 'wide',
  });

  // Add a two-column layout inside the section
  const twoColId = doc.addNode(`${sectionId}:children`, 'twoColumns', {
    gap: 'large',
    leftWidth: '1/2',
    verticalAlign: 'center',
    reverseOnMobile: true,
  });

  // Add image to the left column
  doc.addNode(`${twoColId}:left`, 'imageSection', {
    imageUrl:
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80',
    alt: 'Team working together',
    caption: richText('Teams around the world trust our platform'),
    fullWidth: false,
  });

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
  });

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
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?ixlib=rb-4.0.3&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80',
    companyLogo:
      'https://tailwindui.com/plus-assets/img/logos/tuple-logo-gray-900.svg',
  });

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
  });

  // ==========================================================================
  // CTA Section
  // ==========================================================================
  doc.addNode('root', 'cta', {
    title: heading('Ready to get started?', 2),
    description: richText(
      'Join thousands of teams already using our platform to build amazing experiences.',
    ),
    primaryButtonText: 'Start Free Trial',
    secondaryButtonText: 'Contact Sales',
  });

  return { ydoc, doc };
}
