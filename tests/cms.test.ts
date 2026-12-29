/* „Sveltia CMS“ laikoma savame serveryje: ar visi failai vietoje ir ar jie tie patys, kuriuos išleido autoriai */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const ADMIN = 'public/admin';
const html = readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const [, versija = '', suma = ''] = /src="\.\/sveltia-cms-([\d.]+)\/sveltia-cms\.js" integrity="(sha384-[^"]+)"/.exec(html) ?? [];
const katalogas = path.join(ADMIN, `sveltia-cms-${versija}`);
const kodas = readFileSync(path.join(katalogas, 'sveltia-cms.js'));

test('CMS failas – būtent tas, kurio kontrolinė suma nurodyta, šalia – licencija', () => {
  assert.equal(`sha384-${createHash('sha384').update(kodas).digest('base64')}`, suma);
  assert.ok(existsSync(path.join(katalogas, 'LICENSE.txt')));
  assert.deepEqual(readdirSync(ADMIN).filter((f) => f.startsWith('sveltia-cms-')), [`sveltia-cms-${versija}`], 'senos versijos ištrinamos');
  assert.doesNotMatch(html, /<script[^>]+src="https?:/);
});

test('yra visos dalys, kurias CMS prireikus įsikelia', () => {
  const chunks = path.join(katalogas, 'chunks');
  const dalys = readdirSync(chunks).filter((f) => f.endsWith('.js'));
  assert.ok(dalys.length > 10, `rasta dalių: ${dalys.length}`);
  for (const d of dalys) {
    for (const [, f = ''] of readFileSync(path.join(chunks, d), 'utf8').matchAll(/(?:from|import\(?|new URL\()\s*["'`](\.{1,2}\/[^"'`]+\.(?:js|wasm|woff2))["'`]/g)) {
      assert.ok(existsSync(path.join(chunks, f)), `${d}: trūksta ${f}`);
    }
  }
});

test('vietinės bibliotekų kopijos – tų versijų, kurių prašo CMS', () => {
  const { imports } = JSON.parse(/<script type="importmap">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '{}') as { imports: Record<string, string> };
  assert.equal(Object.keys(imports).length, 2);
  for (const [is, i] of Object.entries(imports)) {
    const [, biblioteka = '', turima] = /^https:\/\/unpkg\.com\/(@?[^@]+)@([\d.]+)\//.exec(is) ?? [];
    const reikia = new RegExp(`["\`]?${biblioteka}["\`]?:\`\\^([\\d.]+)\``).exec(kodas.toString('utf8'))?.[1];
    assert.equal(turima, reikia, biblioteka);
    assert.ok(existsSync(path.join('public', i)), i);
  }
});
