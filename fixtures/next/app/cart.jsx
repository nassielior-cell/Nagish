// SPDX-License-Identifier: MPL-2.0
'use client';
import { useState } from 'react';
export default function Cart() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <button onClick={() => setCount((n) => n + 1)}>Add to cart</button>
      <p role="status">Cart: {count}</p>
    </div>
  );
}
