/* Kurie įkelti failai publikuojami. „Astro“ į dist/ nukopijuoja viską, kas yra public/dokumentai/ –
   ir failus, kurių puslapiuose nebėra (pvz., ištrintos naujienos priedą). Tokie iš dist/ pašalinami:
   ištrynus įrašą, jo dokumentas nebeturi atsidaryti ir tiesiogine nuoroda. Repozitorijoje failai lieka. */
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const KATALOGAS = 'dokumentai';
/** Adresai, kuriais svetainė pasiekiama: tekste gali būti įklijuota ir pilna nuoroda. */
const SVETAINES = new Set(['sbsernai.lt', 'www.sbsernai.lt', 'sb-sernai.github.io']);
const ZENKLAI: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };

const beHtmlZenklu = (t: string): string => t.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (visas, hex, dec, vardas) => {
  if (vardas) return ZENKLAI[vardas.toLowerCase()] ?? visas;
  const kodas = hex ? Number.parseInt(hex, 16) : Number(dec);
  return kodas <= 0x10ffff ? String.fromCodePoint(kodas) : visas;
});

/** Atkoduoja %C5%A0 ir pan.; pavienis procento ženklas laikomas paprastu ženklu. */
export function atkoduoti(kelias: string): string {
  try {
    return decodeURIComponent(kelias.replace(/%(?![0-9a-f]{2})/gi, '%25'));
  } catch {
    return kelias;
  }
}

/** Failai kataloge dokumentai/, į kuriuos nurodo puslapis (`puslapis` – jo adresas, pvz. /naujienos/x/). */
export function nurodytiFailai(html: string, puslapis = '/'): Set<string> {
  const rasti = new Set<string>();
  for (const [, a, b, c] of html.matchAll(/\s(?:href|src|data)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
    const adresas = beHtmlZenklu(a ?? b ?? c ?? '').trim();
    const u = URL.canParse(adresas, `https://sbsernai.lt${puslapis}`) ? new URL(adresas, `https://sbsernai.lt${puslapis}`) : null;
    if (!u || !/^https?:$/.test(u.protocol) || !SVETAINES.has(u.hostname)) continue;
    const kelias = atkoduoti(u.pathname);
    if (kelias.startsWith(`/${KATALOGAS}/`) && !kelias.endsWith('/')) rasti.add(kelias.slice(KATALOGAS.length + 2));
  }
  return rasti;
}

const visiFailai = (katalogas: string): string[] => (existsSync(katalogas)
  ? readdirSync(katalogas, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
      .map((f) => path.relative(katalogas, path.join(f.parentPath, f.name)).replaceAll(path.sep, '/'))
  : []);

/** Iš sukurtos svetainės pašalina įkeltus failus, į kuriuos nenurodo nė vienas jos puslapis; grąžina jų vardus. */
export function pasalintiNenaudojamus(dist: string, viesas: string): string[] {
  // dokumentai/index.html – svetainės puslapis, o ne įkeltas failas
  const ikelti = visiFailai(path.join(viesas, KATALOGAS)).filter((f) => f !== 'index.html');
  if (!ikelti.length) return [];
  const ikeltiHtml = new Set(ikelti.map((f) => `${KATALOGAS}/${f}`));
  const naudojami = new Set<string>();
  for (const f of visiFailai(dist)) {
    if (!f.endsWith('.html') || f.startsWith('admin/') || ikeltiHtml.has(f)) continue;
    for (const n of nurodytiFailai(readFileSync(path.join(dist, f), 'utf8'), `/${f.replace(/index\.html$/, '')}`)) naudojami.add(n);
  }
  const nenaudojami = ikelti.filter((f) => !naudojami.has(f)).sort((a, b) => a.localeCompare(b, 'lt'));
  for (const f of nenaudojami) rmSync(path.join(dist, KATALOGAS, f), { force: true });
  return nenaudojami;
}

/** Pranešimas kūrimo žurnale; „Actions“ lange jis matomas darbo santraukoje. */
export function pranesimas(nenaudojami: string[], actions: boolean): string {
  const tekstas = `Nepublikuojami failai, į kuriuos nenurodo joks puslapis (${nenaudojami.length}): ${nenaudojami.join(', ')}. Jei jų nebereikia, ištrinkite skiltyje „Assets“.`;
  // „Actions“ komandoje eilutės pabaiga ir procento ženklas turi būti užkoduoti
  return actions
    ? `::notice title=Dokumentai::${tekstas.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')}`
    : `[dokumentai] ${tekstas}`;
}
