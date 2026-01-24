import { Cta } from './components/Cta';
import { Features } from './components/Features';
import { Hero } from './components/Hero';
import { ImageSection } from './components/ImageSection';
import { Stats } from './components/Stats';
import { Testimonial } from './components/Testimonial';
import { ctaSchema } from './schemas/cta.schema';
import { featuresSchema } from './schemas/features.schema';
import { heroSchema } from './schemas/hero.schema';
import { imageSectionSchema } from './schemas/image-section.schema';
import { statsSchema } from './schemas/stats.schema';
import { testimonialSchema } from './schemas/testimonial.schema';

/** Schema-only registry for document layer */
export const schemaRegistry = {
  hero: heroSchema,
  features: featuresSchema,
  testimonial: testimonialSchema,
  stats: statsSchema,
  cta: ctaSchema,
  imageSection: imageSectionSchema,
} as const;

/** Full registry with components for rendering */
export const componentRegistry = {
  hero: { schema: heroSchema, component: Hero },
  features: { schema: featuresSchema, component: Features },
  testimonial: { schema: testimonialSchema, component: Testimonial },
  stats: { schema: statsSchema, component: Stats },
  cta: { schema: ctaSchema, component: Cta },
  imageSection: { schema: imageSectionSchema, component: ImageSection },
} as const;
