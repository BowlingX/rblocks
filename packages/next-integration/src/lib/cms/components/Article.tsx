import type { ArticleProps } from '../schemas/article.schema';

export function Article({ content }: ArticleProps) {
  return (
    <article className="mx-auto max-w-3xl px-6 py-12 lg:px-8 prose prose-gray">
      {content}
    </article>
  );
}
