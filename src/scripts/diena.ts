/* Kuri diena šiandien, nustato lankytojo naršyklė, todėl puslapis teisingas, kad ir kada sukurtas. Čia
   tvarkoma viskas, kas nuo dienos priklauso: savaitės lenta, artimiausias išvežimas, vanduo, lentelių
   žymėjimas, renginių sąrašai ir svarbaus pranešimo juosta.

   Skriptas įrašomas į patį HTML (Maketas.astro, src/lib/iterpiamas-skriptas.ts) ir iškviečiamas iškart po
   kiekvienos nuo dienos priklausančios vietos (Siandien.astro). HTML tos vietos sukuriamos tokios, kokios
   tinka be „JavaScript“, ir pažymimos data-laukia: kol skriptas jų nesutvarkė, naršyklė jų nerodo
   (papildymai.css). Neįsikėlus pačiam skriptui, niekas neslepiama. */
import { siandienLietuvoje, arData, savaitesDiena, type Iso } from '../lib/datos.ts';
import { artimiausias } from '../lib/atliekos.ts';
import {
  isvezimoSakinys, pakanka, savaite, savaitesHtml, siandienosTekstas, vandensBusena, vanduoSiandien, type LentosDuomenys,
} from '../lib/savaite.ts';

const saknis = document.documentElement;
const visi = <E extends HTMLElement = HTMLElement>(zyme: string): E[] => [...document.querySelectorAll<E>(zyme)];
const vienas = (zyme: string): HTMLElement | null => document.querySelector<HTMLElement>(zyme);
const tekstas = (zyme: string, t: string): void => { for (const e of visi(zyme)) if (e.textContent !== t) e.textContent = t; };

/** Kūrimo režime (npm run dev) dieną ir sezoną galima pakeisti adresu: /?diena=2026-07-27&sezonas=taip */
const bandymas = (vardas: string): string =>
  (import.meta.env.DEV ? new URLSearchParams(location.search).get(vardas) ?? '' : '');

function duomenys(): LentosDuomenys | null {
  const d = JSON.parse(document.getElementById('lentos-duomenys')?.textContent ?? 'null') as LentosDuomenys | null;
  const sezonas = bandymas('sezonas');
  if (d && sezonas) d.vanduo.sezonas = sezonas === 'taip';
  return d;
}

function rodomaDiena(): Iso {
  const diena = bandymas('diena');
  if (arData(diena)) return diena;
  return 'fiksuota' in saknis.dataset ? (saknis.dataset['diena'] ?? '') : siandienLietuvoje();
}

/** Savaitės lenta ir žymėjimai. Be duomenų tai dienai (d – null) viskas lieka taip, kaip be „JavaScript“. */
function lenta(d: LentosDuomenys | null, siandien: Iso): void {
  for (const e of visi('[data-lenta]')) e.hidden = !d;
  for (const e of visi('[data-be-lentos]')) e.hidden = d !== null;
  const kitas = d ? artimiausias(d.datos, d.rusys, siandien)?.data : undefined;
  for (const tr of visi('[data-menuo]')) tr.classList.toggle('is-now', d !== null && siandien.startsWith(tr.dataset['menuo'] ?? '-'));
  for (const td of visi('[data-datos]')) {
    td.classList.toggle('is-next', kitas !== undefined && (td.dataset['datos'] ?? '').split(' ').includes(kitas));
  }
  visi('[data-vanduo-lentele] tbody tr').forEach((tr, i) => {
    tr.classList.toggle('is-now', Boolean(d?.vanduo.sezonas) && i === savaitesDiena(siandien));
  });
  if (!d) return;

  tekstas('[data-siandien]', siandienosTekstas(siandien));
  tekstas('[data-isvezimas]', isvezimoSakinys(d, siandien));
  tekstas('[data-vanduo]', vanduoSiandien(d.vanduo, siandien));
  const busena = vandensBusena(d.vanduo, siandien);
  tekstas('[data-vanduo-etikete]', busena.etikete);
  tekstas('[data-vanduo-busena]', busena.reiksme);
  const juosta = vienas('[data-savaite]');
  if (juosta) {
    const { dienos, rami } = savaite(d, siandien);
    // data-savaite – kurios dienos juosta jau nupiešta
    if (juosta.dataset['savaite'] !== siandien) juosta.innerHTML = savaitesHtml(dienos);
    juosta.dataset['savaite'] = siandien;
    juosta.classList.toggle('is-quiet', rami);
    const pastaba = vienas('[data-rami]');
    if (pastaba) pastaba.hidden = !rami;
  }
}

/** Praėjusių metų grafikas neberodomas, jei puslapyje yra ir naujesnis. */
function metai(siandien: Iso): void {
  for (const e of visi('[data-metai-iki]')) e.hidden = (e.dataset['metaiIki'] ?? '') < siandien.slice(0, 4);
}

function renginiai(siandien: Iso): void {
  for (const sarasas of visi('[data-artimiausi]')) {
    const ivyke = vienas('[data-ivyke]');
    let liko = [...sarasas.children] as HTMLElement[];
    for (const r of liko.filter((x) => (x.dataset['renginys'] ?? '') < siandien)) {
      r.classList.add('is-past');
      // Renginių puslapyje įvykęs renginys perkeliamas į „Įvykę“, pagrindiniame – pašalinamas
      if (ivyke) ivyke.prepend(r);
      else r.remove();
    }
    liko = [...sarasas.children] as HTMLElement[];
    const riba = Number(sarasas.dataset['artimiausi']) || Infinity;
    liko.forEach((r, i) => { r.hidden = i >= riba; });
    const nera = vienas('[data-artimiausiu-nera]');
    if (nera) nera.hidden = liko.length > 0;
    const ivykusiuNera = vienas('[data-ivykusiu-nera]');
    if (ivykusiuNera && ivyke) ivykusiuNera.hidden = ivyke.children.length > 0;
  }
}

function svarbu(siandien: Iso): void {
  let rodomas = false;
  for (const p of visi('.alert[data-iki]')) {
    const galioja = (p.dataset['iki'] ?? '') >= siandien;
    p.hidden = !galioja || rodomas;
    rodomas ||= galioja;
  }
}

let rodyta = rodomaDiena();

/** Sutvarko viską, kas iki šios vietos jau yra puslapyje. Kviečiama kelis kartus, todėl kartojama be pasekmių. */
export default function tikslinti(): void {
  rodyta = rodomaDiena();
  try {
    metai(rodyta);
    renginiai(rodyta);
    svarbu(rodyta);
    const d = duomenys();
    lenta(d && pakanka(d, rodyta) ? d : null, rodyta);
  } catch (e) {
    console.error(e);
    lenta(null, rodyta);
  } finally {
    for (const e of visi('[data-laukia]')) e.removeAttribute('data-laukia');
  }
}

/* Puslapis gali likti atidarytas per vidurnaktį: tikrinama grįžus į skirtuką ir kas minutę */
const atnaujinti = (): void => { if (rodomaDiena() !== rodyta) tikslinti(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) atnaujinti(); });
window.addEventListener('pageshow', (e) => { if (e.persisted) atnaujinti(); });
setInterval(atnaujinti, 60_000);

// Tik nuo čia vietos, pažymėtos data-laukia, slepiamos: iki šiol įvykus klaidai, jos lieka matomos
saknis.dataset['tikslinama'] = '';
