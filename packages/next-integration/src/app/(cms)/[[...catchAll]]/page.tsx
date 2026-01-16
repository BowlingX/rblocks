// app/page.tsx
import { TestHocuspocus } from '@/components/cms/TestHocuspocus';
import Wrapped from '@/lib/components/tests/Wrapped';

// This is the main Server Component for the page
export default async function Home({ params }: PageProps<'/[[...catchAll]]'>) {
  const t = await params;
  const [id] = t.catchAll || [];

  return (
    <main>
      <TestHocuspocus id={id}>
        <Wrapped />
      </TestHocuspocus>
    </main>
  );
}
