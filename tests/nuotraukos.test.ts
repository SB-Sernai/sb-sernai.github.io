/* Kokie nuotraukos dydžiai kuriami */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import YAML from 'yaml';
import { DIDESNES, IKELIAMA, MINIATIUROS, koduojami, perziuros, straipsnio } from '../src/lib/nuotraukos.ts';

const v = (width: number, format = 'webp'): { width: number; format: string } => ({ width, format });

test('albumo nuotrauka: ne daugiau kaip 3 kodavimai, peržiūroje – pats įkeltas failas', () => {
  const visi = (x: ReturnType<typeof v>): number[] => [...koduojami(x, MINIATIUROS), ...perziuros(x)];
  assert.deepEqual(visi(v(200)), [200]);
  assert.deepEqual(visi(v(360)), [360]);
  assert.deepEqual(visi(v(500)), [360, 500]);
  assert.deepEqual(visi(v(1000)), [360, 640]);
  assert.deepEqual(visi(v(1600)), [360, 640]);
  assert.deepEqual(visi(v(2000)), [360, 640, 1200]);
  assert.deepEqual(visi(v(800, 'svg')), []);
  assert.deepEqual(koduojami(v(1600), DIDESNES), [360, 640, 960]);
});

test('straipsnio nuotrauka', () => {
  assert.deepEqual(straipsnio(v(1600)), { plociai: [760, 1100], originalas: true });
  assert.deepEqual(straipsnio(v(2000)), { plociai: [760, 1100], originalas: true });
  assert.deepEqual(straipsnio(v(900)), { plociai: [760, 1100], originalas: false });
  assert.deepEqual(straipsnio(v(4000, 'jpg')), { plociai: [760, 1100, 1520], originalas: false });
  assert.equal(straipsnio(v(4000)).originalas, false);
});

test('/admin nuotraukas mažina iki to paties pločio', () => {
  const k = YAML.parse(readFileSync('public/admin/config.yml', 'utf8'), { merge: true }) as { media_libraries: { all: { max_file_size: number; transformations: { raster_image: object } } } };
  assert.deepEqual(k.media_libraries.all.transformations.raster_image, { format: 'webp', quality: 80, width: IKELIAMA, height: IKELIAMA });
  assert.equal(k.media_libraries.all.max_file_size, 15 * 1024 * 1024);
});
