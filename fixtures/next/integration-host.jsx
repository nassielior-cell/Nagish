// SPDX-License-Identifier: MPL-2.0
'use client';
import { useState } from 'react';
import Link from 'next/link';
export default function IntegrationHost({ base, product = false }) {
  const [count, setCount] = useState(0);
  return (
    <main>
      <h1>{product ? 'Product' : 'Home'}</h1>
      <p data-integration-text>Readable host content.</p>
      <Link href={base + (product ? '' : '/product')}>Change route</Link>
      <button onClick={() => setCount(count + 1)}>Add item</button>
      <p role="status">Items: {count}</p>
    </main>
  );
}
