// SPDX-License-Identifier: MPL-2.0
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
function App() {
  const [route, setRoute] = useState('collection'),
    [count, setCount] = useState(0);
  const navigate = () => {
    const next = route === 'collection' ? 'product' : 'collection';
    history.pushState({}, '', `/lab/spa?route=${next}`);
    setRoute(next);
  };
  React.useEffect(() => {
    const back = () => setRoute(new URLSearchParams(location.search).get('route') ?? 'collection');
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  return (
    <>
      <header className="site-header">
        <strong className="brand">STILL / React</strong>
        <button onClick={navigate}>Change route</button>
      </header>
      <main key={route}>
        <p className="eyebrow">A real React SPA fixture</p>
        <h1>{route === 'collection' ? 'Objects for slow living.' : 'A considered little vase.'}</h1>
        <p data-spa-text>Text replaced by a client-side route transition.</p>
        <button onClick={() => setCount(count + 1)}>Add to cart</button>
        <p role="status">Cart: {count}</p>
      </main>
    </>
  );
}
createRoot(document.getElementById('app')!).render(<App />);
