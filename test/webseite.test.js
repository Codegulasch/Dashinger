// Die Vorschau auf der Webseite muss zur App passen.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
const R = new URL('..', import.meta.url).pathname;
test('docs/demo ist auf dem Stand von web/ (sonst: npm run webseite)', () => {
  for (const o of ['js', 'lib']) for (const d of fs.readdirSync(path.join(R, 'web', o))) assert.ok(fs.readFileSync(path.join(R, 'web', o, d)).equals(fs.readFileSync(path.join(R, 'docs/demo', o, d))), `${o}/${d}`);
  assert.ok(fs.readFileSync(R + 'docs/index.html', 'utf8').includes(JSON.parse(fs.readFileSync(R + 'package.json')).version));
});
