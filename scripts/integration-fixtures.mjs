// SPDX-License-Identifier: MPL-2.0
import { mkdir, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { integrationFile } from '../site/integration.ts';

export async function integrationFixtures() {
  await mkdir('.cache/frameworks', { recursive: true });
  await mkdir('fixtures/next/generated', { recursive: true });
  for (const statement of ['with', 'without']) {
    const draft = {
      language: 'auto',
      defaultLanguage: 'en',
      color: '#563830',
      position: 'right',
      offset: 72,
      statementUrl: statement === 'with' ? '/lab/statement.html' : '',
      statementChoice: statement === 'with' ? 'existing' : 'none',
      statementAcknowledged: true,
    };
    await writeFile(
      `fixtures/next/generated/${statement}.jsx`,
      integrationFile(
        { ...draft, statementUrl: statement === 'with' ? '/integration-statement' : '' },
        'http://127.0.0.1:4173',
        'next',
      ),
    );
    await writeFile(
      `.cache/frameworks/${statement}.jsx`,
      integrationFile(draft, 'http://127.0.0.1:4173', 'react'),
    );
    await writeFile(
      `.cache/frameworks/entry-${statement}.jsx`,
      `import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import NagishWidget from './${statement}.jsx';
function App() {
  const [route, setRoute] = useState('Home');
  const [count, setCount] = useState(0);
  return <><NagishWidget /><main><h1>{route}</h1><p data-integration-text>Readable host content.</p>
    <button onClick={() => setRoute(route === 'Home' ? 'Product' : 'Home')}>Change route</button>
    <button onClick={() => setCount(count + 1)}>Add item</button><p role="status">Items: {count}</p></main></>;
}
createRoot(document.getElementById('app')).render(<StrictMode><App /></StrictMode>);`,
    );
    await build({
      entryPoints: [`.cache/frameworks/entry-${statement}.jsx`],
      outfile: `dist/lab/integration-react-${statement}.js`,
      bundle: true,
      jsx: 'automatic',
    });
    await writeFile(
      `dist/lab/integration-react-${statement}.html`,
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Generated React integration</title></head><body><div id="app"></div><script defer src="/dist/lab/integration-react-${statement}.js"></script></body></html>`,
    );
  }
}
