/* Smulkūs teksto pagalbininkai. */

/** Paruošia tekstą įterpti į HTML (ir į atributą). */
export function html(tekstas: string): string {
  return tekstas.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Lietuviška daugiskaita: 1 nuotrauka, 2 nuotraukos, 10 nuotraukų, 21 nuotrauka. */
export function kiekis(n: number, vienas: string, keli: string, daug: string): string {
  const d = n % 10;
  const s = n % 100;
  const zodis = d === 1 && s !== 11 ? vienas : d >= 2 && !(s >= 12 && s <= 19) ? keli : daug;
  return `${n} ${zodis}`;
}

export const nuotrauku = (n: number): string => kiekis(n, 'nuotrauka', 'nuotraukos', 'nuotraukų');

/** Failo dydis lietuviškai: 96 KB, 1,2 MB. */
export function failoDydis(baitai: number): string {
  if (baitai < 1024 * 1024) return `${Math.max(1, Math.round(baitai / 1024))} KB`;
  return `${(baitai / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

/** Markdown paverčia paprastu tekstu santraukai. */
export function beMarkdown(markdown: string): string {
  return markdown
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/(\*\*|__|[*_`~])/g, '')
    .replace(/\\([^\w\s])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Teksto pradžia iki `riba` ženklų: pirmiausia bandoma baigti sakinio, jei ne – žodžio pabaiga. */
export function istrauka(markdown: string, riba = 220): string {
  const tekstas = beMarkdown(markdown);
  if (tekstas.length <= riba) return tekstas;
  const pradzia = tekstas.slice(0, riba + 1);
  const sakiniai = [...pradzia.matchAll(/[.!?](?=\s+\p{Lu})/gu)];
  const galas = sakiniai.at(-1)?.index ?? -1;
  if (galas >= 80) return pradzia.slice(0, galas + 1);
  const tarpas = pradzia.lastIndexOf(' ');
  return `${pradzia.slice(0, tarpas > 0 ? tarpas : riba).replace(/[\s,;:–—-]+$/, '')}…`;
}

/** „Valdybos pirmininkas“ → „Pirmininkas“: trumpai poraštėje ir plytelėje. */
export function trumposPareigos(pareigos: string): string {
  const t = pareigos.replace(/^valdybos\s+/i, '');
  return t.charAt(0).toLocaleUpperCase('lt') + t.slice(1);
}

/** Žmogaus inicialai: pirmojo ir paskutinio žodžio raidės; be vardo – pareigų pirmoji raidė. Skliaustuose įrašytos
    pareigos („Vardenis Pavardenis (pirmininkas)“) – ne vardo dalis. */
export function inicialai(vardas: string, pareigos = ''): string {
  const raides = (t: string): string[] => t.replace(/\([^)]*\)?/g, ' ').split(/\s+/).flatMap((z) => /\p{L}/u.exec(z) ?? []);
  const v = raides(vardas);
  return (v.length ? [v[0], ...v.slice(1).slice(-1)] : raides(pareigos).slice(0, 1)).join('').toLocaleUpperCase('lt');
}

/** Neskaidomi tarpai: „14 d.“ ir „8–10 val.“ neišskiriami per dvi eilutes, brūkšnys nepradeda eilutės. */
export const tarpai = (t: string): string =>
  t.replace(/(\d) (?=(?:d|m|val|min|mėn|a|p|kv|proc|Eur|eur)\.|€|%)/g, '$1\u00a0').replace(/ (?=[–—] )/g, '\u00a0');

/** Adreso trumpiniai („Klaipėdos r. sav.“) nenukeliami į kitą eilutę atskirai nuo žodžio. */
export const adresas = (t: string): string => t.replace(/ (?=(?:al|g|k|r|sav|sen|pr)\.)/g, '\u00a0').replace(/\. (?=\d)/g, '.\u00a0');
