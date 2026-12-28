/* Ar svetainė susikuria su neužpildytu, nepilnu ir klaidingu turiniu */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { kurti as kurtiSvetaine } from './kurti.mjs';

async function kurti(rusis: 'pilnas' | 'tuscias', aplinka: Record<string, string>): Promise<{ isvestis: string; puslapis: (k: string) => string }> {
  const { isvestis } = await kurtiSvetaine(rusis, rusis, aplinka);
  await promisify(execFile)(process.execPath, ['scripts/tikrinti-nuorodas.mjs', `.bandymai/${rusis}`]);
  return { isvestis, puslapis: (k) => readFileSync(`.bandymai/${rusis}/${k}index.html`, 'utf8') };
}

test('tuščias turinys: visur rodomos tuščios būsenos', async () => {
  const { isvestis, puslapis } = await kurti('tuscias', { SIANDIEN: '2027-01-18' });
  assert.doesNotMatch(isvestis, /\[WARN\]|\[turinys\]/);
  assert.match(puslapis(''), /Naujienų dar nėra\./);
  assert.match(puslapis(''), /Vėlesnis grafikas dar nepaskelbtas/);
  assert.match(puslapis('renginiai/'), /Artimiausių renginių kol kas nenumatyta\./);
  assert.match(puslapis('dokumentai/'), /Dokumentų dar nėra\./);
  assert.match(puslapis('galerija/'), /Nuotraukų dar nėra\./);
  assert.match(puslapis('tvarkarasciai/'), /Vėlesnis grafikas dar nepaskelbtas/);
  for (const k of ['', 'kontaktai/', 'tvarkarasciai/']) assert.doesNotMatch(puslapis(k), /undefined|null|NaN|\[object/);
});

test('pilnas turinys: klaidingi įrašai praleidžiami su įspėjimu, kiti rodomi', async () => {
  const { isvestis, puslapis } = await kurti('pilnas', { SIANDIEN: '2026-07-27', SEZONAS: 'taip' });
  for (const z of ['be-pavadinimo', 'nera.pdf', 'nera.jpg', 'tuscias', 'puslapiai/kontaktai']) assert.ok(isvestis.includes(z), `turi įspėti: ${z}`);
  assert.match(puslapis(''), /class="alert"/);
  assert.match(puslapis('naujienos/'), /Puslapis 1 iš 3/);
  assert.match(puslapis('naujienos/'), /tag--fb/);
  assert.match(puslapis('naujienos/2026-07-24-facebook/'), /Žiūrėti „Facebook“/);
  const n = puslapis('naujienos/2026-07-25-visi-laukai/');
  assert.match(n, /Bandomasis priedas/);
  assert.doesNotMatch(n, /Dingęs priedas|nera\.jpg/);
  assert.match(n, /srcset="[^"]+\.webp/);
  assert.doesNotMatch(puslapis('dokumentai/'), /Dokumentas be failo/);
  assert.match(puslapis('kontaktai/'), /id="rekvizitai"/);
  assert.ok(!existsSync('.bandymai/pilnas/galerija/2026-07-01-tuscias'));
});
