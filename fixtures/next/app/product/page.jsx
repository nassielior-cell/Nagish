// SPDX-License-Identifier: MPL-2.0
import Link from 'next/link';
export default function Product() {
  return (
    <main>
      <p>Next.js App Router · client navigation</p>
      <h1>A considered little vase.</h1>
      <p data-next-text>
        This route was rendered by Next.js. Display preferences apply to the replacement content.
      </p>
      <Link href="/">Back to collection</Link>
    </main>
  );
}
