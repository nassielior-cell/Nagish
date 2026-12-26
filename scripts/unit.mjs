// SPDX-License-Identifier: MPL-2.0
import { spawn } from 'node:child_process';
import { readdir, mkdir, writeFile } from 'node:fs/promises';
const files = (await readdir('tests'))
  .filter((name) => name.endsWith('.test.ts'))
  .sort()
  .map((name) => `tests/${name}`);
const child = spawn(process.execPath, ['--experimental-strip-types', '--test', ...files], {
  stdio: ['ignore', 'pipe', 'inherit'],
});
let output = '';
child.stdout.on('data', (chunk) => {
  output += chunk;
  process.stdout.write(chunk);
});
const code = await new Promise((resolve, reject) => {
  child.once('error', reject);
  child.once('exit', resolve);
});
const count = (key) => Number(output.match(new RegExp(`^# ${key} (\\d+)`, 'm'))?.[1] ?? 0);
await mkdir('.cache', { recursive: true });
await writeFile(
  '.cache/unit-results.json',
  JSON.stringify(
    {
      tests: count('tests'),
      passed: count('pass'),
      failed: count('fail'),
      skipped: count('skipped'),
      exitCode: code,
    },
    null,
    2,
  ),
);
if (code !== 0) process.exit(code ?? 1);
