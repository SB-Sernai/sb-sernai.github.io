/* Kurie įkelti failai patenka į publikuojamą svetainę */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { nurodytiFailai, pasalintiNenaudojamus, pranesimas } from '../src/lib/publikuojami-dokumentai.ts';

const katalogai: string[] = [];
after(() => { for (const k of katalogai) rmSync(k, { recursive: true, force: true }); });

/** Sukuria dist/ ir public/: `ikelti` failai yra abiejuose, kaip po „Astro“ kūrimo. */
function svetaine(ikelti: string[], puslapiai: Record<string, string>): { dist: string; viesas: string; yra: (f: string) => boolean } {
  const saknis = mkdtempSync(path.join(tmpdir(), 'sb-dokumentai-'));
  katalogai.push(saknis);
  const rasyti = (f: string, t: string): void => { mkdirSync(path.dirname(path.join(saknis, f)), { recursive: true }); writeFileSync(path.join(saknis, f), t); };
  for (const f of ikelti) for (const k of ['dist', 'viesas']) rasyti(`${k}/dokumentai/${f}`, 'PDF');
  for (const [f, t] of Object.entries(puslapiai)) rasyti(`dist/${f}`, t);
  return { dist: path.join(saknis, 'dist'), viesas: path.join(saknis, 'viesas'), yra: (f) => existsSync(path.join(saknis, 'dist/dokumentai', f)) };
}
const rasti = (html: string, puslapis?: string): string[] => [...nurodytiFailai(html, puslapis)];

test('naudojamas failas publikuojamas, nenaudojamas – ne, repozitorijos failai neliečiami', () => {
  const s = svetaine(['a.pdf', 'b.pdf', 'poaplankis/c.pdf', 'poaplankis/d.pdf'], {
    'dokumentai/index.html': '<a class="doc__title" href="/dokumentai/a.pdf">A</a>',
    'naujienos/x/index.html': '<p>Žr. <a href="/dokumentai/poaplankis/c.pdf">čia</a></p>',
  });
  assert.deepEqual(pasalintiNenaudojamus(s.dist, s.viesas), ['b.pdf', 'poaplankis/d.pdf']);
  assert.deepEqual(['a.pdf', 'b.pdf', 'poaplankis/c.pdf', 'poaplankis/d.pdf', 'index.html'].map(s.yra), [true, false, true, false, true]);
  assert.ok(existsSync(path.join(s.viesas, 'dokumentai/b.pdf')));
});

test('nuoroda iš administravimo lango ar iš paties įkelto failo nelaikoma naudojimu', () => {
  const s = svetaine(['a.pdf', 'b.pdf', 'puslapis.html'], {
    'index.html': '<p>/dokumentai/a.pdf</p>',
    'admin/index.html': '<a href="/dokumentai/a.pdf">A</a>',
    'dokumentai/puslapis.html': '<a href="/dokumentai/b.pdf">B</a>',
  });
  assert.deepEqual(pasalintiNenaudojamus(s.dist, s.viesas), ['a.pdf', 'b.pdf', 'puslapis.html']);
});

test('įkeltų failų nėra – nieko nedaroma', () => {
  const s = svetaine([], { 'dokumentai/index.html': '<p>Dokumentų dar nėra.</p>' });
  assert.deepEqual(pasalintiNenaudojamus(s.dist, s.viesas), []);
  assert.ok(s.yra('index.html'));
});

test('vardai su didžiosiomis raidėmis, tarpais, lietuviškais ir koduotais ženklais', () => {
  const failai = ['Protokolas 2026 (Šernai).PDF', 'a & b.pdf', '100% planas.pdf', 'klausimas?.pdf'].filter((f) => process.platform !== 'win32' || !f.includes('?'));
  const s = svetaine([...failai, 'protokolas.pdf'], {
    'index.html': `<a href="/dokumentai/Protokolas%202026%20(%C5%A0ernai).PDF">1</a> <a href="/dokumentai/a%20&amp;%20b.pdf">2</a>
      <a href="/dokumentai/100%25%20planas.pdf">3</a> <a href="/dokumentai/klausimas%3F.pdf">4</a> <a href="/dokumentai/Protokolas.pdf">5</a>`,
  });
  // „GitHub Pages“ skiria didžiąsias raides: Protokolas.pdf nėra protokolas.pdf
  assert.deepEqual(pasalintiNenaudojamus(s.dist, s.viesas), ['protokolas.pdf']);
  assert.ok(failai.every(s.yra));
});

test('kaip gali būti užrašyta nuoroda', () => {
  assert.deepEqual(rasti('<a href="/dokumentai/a.pdf#page=3">'), ['a.pdf']);
  assert.deepEqual(rasti('<a href="/dokumentai/a.pdf?v=2">'), ['a.pdf']);
  assert.deepEqual(rasti("<a class=x href='/dokumentai/a.pdf'>"), ['a.pdf']);
  assert.deepEqual(rasti('<A HREF=/dokumentai/a.pdf>'), ['a.pdf']);
  assert.deepEqual(rasti('<a href="../../dokumentai/a.pdf">', '/naujienos/x/'), ['a.pdf']);
  assert.deepEqual(rasti('<a href="/dokumentai/%C5%A1.pdf"><a href="/dokumentai/š.pdf"><a href="/dokumentai/&#353;.pdf">'), ['š.pdf']);
  assert.deepEqual(rasti('<a href="/dokumentai/50% planas.pdf">'), ['50% planas.pdf']);
  for (const h of ['https://sbsernai.lt', 'http://sbsernai.lt', 'https://www.sbsernai.lt', 'https://sb-sernai.github.io', '//sbsernai.lt']) {
    assert.deepEqual(rasti(`<a href="${h}/dokumentai/a.pdf">`), ['a.pdf'], h);
  }
  for (const h of ['https://kitas.lt/dokumentai/a.pdf', 'mailto:a@b.lt', '/dokumentai/', '/kontaktai/', '#a', 'http://[']) assert.deepEqual(rasti(`<a href="${h}">`), [], h);
});

test('pranešimas „Actions“ lange telpa į vieną eilutę ir negali būti suklastotas failo vardu', () => {
  assert.equal(pranesimas(['a.pdf', 'b.pdf'], false), '[dokumentai] Nepublikuojami failai, į kuriuos nenurodo joks puslapis (2): a.pdf, b.pdf. Jei jų nebereikia, ištrinkite skiltyje „Assets“.');
  const p = pranesimas(['100%\n::error::x.pdf'], true);
  assert.match(p, /^::notice title=Dokumentai::/);
  assert.ok(!p.includes('\n') && p.includes('100%25%0A'));
});
