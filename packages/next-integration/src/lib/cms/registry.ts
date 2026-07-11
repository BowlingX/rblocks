import type { ComponentRegistry, SchemaRegistry } from '@rblocks/core/cms'

import { Article } from './components/Article'
import { AssetShowcase } from './components/AssetShowcase'
import { Banner } from './components/Banner'
import { ContentBlock } from './components/ContentBlock'
import { Cta } from './components/Cta'
import { Features } from './components/Features'
import { Hero } from './components/Hero'
import { ImageSection } from './components/ImageSection'
import { MediaPage } from './components/MediaPage'
import { ProductList } from './components/ProductList'
import { Promo } from './components/Promo'
import { Section } from './components/Section'
import { Showcase } from './components/Showcase'
import { Stack } from './components/Stack'
import { Stats } from './components/Stats'
import { Testimonial } from './components/Testimonial'
import { TestimonialGrid } from './components/TestimonialGrid'
import { TwoColumns } from './components/TwoColumns'
import { Weather } from './components/Weather'
import { articleSchema } from './schemas/article.schema'
import { assetShowcaseSchema } from './schemas/asset-showcase.schema'
import { bannerSchema } from './schemas/banner.schema'
import { contentBlockSchema } from './schemas/content-block.schema'
import { ctaSchema } from './schemas/cta.schema'
import { featuresSchema } from './schemas/features.schema'
import { heroSchema } from './schemas/hero.schema'
import { imageSectionSchema } from './schemas/image-section.schema'
import { mediaPageSchema } from './schemas/media-page.schema'
import { productListSchema } from './schemas/product-list.schema'
import { promoSchema } from './schemas/promo.schema'
import { sectionSchema } from './schemas/section.schema'
import { showcaseSchema } from './schemas/showcase.schema'
import { stackSchema } from './schemas/stack.schema'
import { statsSchema } from './schemas/stats.schema'
import { testimonialGridSchema } from './schemas/testimonial-grid.schema'
import { testimonialSchema } from './schemas/testimonial.schema'
import { twoColumnsSchema } from './schemas/two-columns.schema'
import { weatherSchema } from './schemas/weather.schema'

export const schemaRegistry = {
  article: articleSchema,
  assetShowcase: assetShowcaseSchema,
  banner: bannerSchema,
  contentBlock: contentBlockSchema,
  hero: heroSchema,
  features: featuresSchema,
  testimonial: testimonialSchema,
  testimonialGrid: testimonialGridSchema,
  stats: statsSchema,
  cta: ctaSchema,
  imageSection: imageSectionSchema,
  section: sectionSchema,
  showcase: showcaseSchema,
  stack: stackSchema,
  twoColumns: twoColumnsSchema,
  weather: weatherSchema,
  productList: productListSchema,
  promo: promoSchema,
  mediaPage: mediaPageSchema,
} satisfies SchemaRegistry

export type AppSchemaRegistry = typeof schemaRegistry

export const componentRegistry: ComponentRegistry<AppSchemaRegistry> = {
  article: { schema: articleSchema, component: Article },
  assetShowcase: { schema: assetShowcaseSchema, component: AssetShowcase },
  banner: { schema: bannerSchema, component: Banner },
  contentBlock: { schema: contentBlockSchema, component: ContentBlock },
  hero: { schema: heroSchema, component: Hero },
  features: { schema: featuresSchema, component: Features },
  testimonial: { schema: testimonialSchema, component: Testimonial },
  testimonialGrid: {
    schema: testimonialGridSchema,
    component: TestimonialGrid,
  },
  stats: { schema: statsSchema, component: Stats },
  cta: { schema: ctaSchema, component: Cta },
  imageSection: { schema: imageSectionSchema, component: ImageSection },
  section: { schema: sectionSchema, component: Section },
  showcase: { schema: showcaseSchema, component: Showcase },
  stack: { schema: stackSchema, component: Stack },
  twoColumns: { schema: twoColumnsSchema, component: TwoColumns },
  weather: { schema: weatherSchema, component: Weather },
  productList: { schema: productListSchema, component: ProductList },
  promo: { schema: promoSchema, component: Promo },
  mediaPage: { schema: mediaPageSchema, component: MediaPage },
}
