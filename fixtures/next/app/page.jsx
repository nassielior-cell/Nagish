// SPDX-License-Identifier: MPL-2.0
import Link from 'next/link';
export default function Home() {
  return (
    <main>
      <p>Next.js App Router · server-rendered page</p>
      <h1>Objects for slow living.</h1>
      <p data-next-text>
        Thoughtful materials, simple forms. The external widget lives outside the route tree.
      </p>
      <Link href="/product">Explore the vase</Link>
    </main>
  );
}
