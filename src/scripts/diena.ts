/* Puslapis perkuriamas kasnakt (atliekų grafikas šaltinyje tikrinamas rečiau). Jei nuo to laiko pasikeitė data (arba kūrimas vėluoja),
   šis skriptas patikslina viską, kas nuo jos priklauso: savaitės lentą, artimiausią išvežimą,
   vandenį, lentelių žymėjimą, renginių sąrašus ir svarbaus pranešimo juostą. */
import { siandienLietuvoje, arData, savaitesDiena, type Iso } from '../lib/datos.ts';
import { artimiausias } from '../lib/atliekos.ts';
import {
  isvezimoSakinys, savaite, savaitesHtml, siandienosTekstas, vandensBusena, vanduoSiandien, type LentosDuomenys,
} from '../lib/savaite.ts';

const saknis = document.documentElement;
const visi = <E extends HTMLElement = HTMLElement>(zyme: string): E[] => [...document.querySelectorAll<E>(zyme)];
const vienas = (zyme: string): HTMLElement | null => document.querySelector<HTMLElement>(zyme);
const tekstas = (zyme: string, t: string): void => { for (const e of visi(zyme)) e.textContent = t; };

function duomenys(): LentosDuomenys | null {
  const e = document.getElementById('lentos-duomenys');
  return e ? (JSON.parse(e.textContent ?? 'null') as LentosDuomenys | null) : null;
}

/** Kurią dieną rodyti. Kūrimo režime (npm run dev) datą galima pakeisti adresu:
    /?diena=2026-07-27&sezonas=taip */
function rodomaDiena(d: LentosDuomenys | null): Iso {
  if (import.meta.env.DEV) {
    const p = new URLSearchParams(location.search);
    const sezonas = p.get('sezonas');
    if (d && sezonas) d.vanduo.sezonas = sezonas === 'taip';
    const diena = p.get('diena') ?? '';
    if (arData(diena)) return diena;
  }
  return 'fiksuota' in saknis.dataset ? (saknis.dataset['diena'] ?? '') : siandienLietuvoje();
}

function lenta(d: LentosDuomenys, siandien: Iso): void {
  tekstas('[data-siandien]', siandienosTekstas(siandien));
  tekstas('[data-isvezimas]', isvezimoSakinys(d, siandien));
  tekstas('[data-vanduo]', vanduoSiandien(d.vanduo, siandien));
  const juosta = vienas('[data-savaite]');
  if (juosta) {
    const { dienos, rami } = savaite(d, siandien);
    juosta.innerHTML = savaitesHtml(dienos);
    juosta.classList.toggle('is-quiet', rami);
    const pastaba = vienas('[data-rami]');
    if (pastaba) pastaba.hidden = !rami;
  }

  const kitas = artimiausias(d.datos, d.rusys, siandien)?.data;
  for (const tr of visi('[data-menuo]')) tr.classList.toggle('is-now', siandien.startsWith(tr.dataset['menuo'] ?? '-'));
  for (const td of visi('[data-datos]')) {
    td.classList.toggle('is-next', kitas !== undefined && (td.dataset['datos'] ?? '').split(' ').includes(kitas));
  }

  const busena = vandensBusena(d.vanduo, siandien);
  tekstas('[data-vanduo-etikete]', busena.etikete);
  tekstas('[data-vanduo-busena]', busena.reiksme);
  visi('[data-vanduo-lentele] tbody tr').forEach((tr, i) => {
    tr.classList.toggle('is-now', d.vanduo.sezonas && i === savaitesDiena(siandien));
  });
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

let parodyta = saknis.dataset['diena'] ?? '';

export function atnaujinti(): void {
  const d = duomenys();
  const siandien = rodomaDiena(d);
  if (siandien === parodyta && !(import.meta.env.DEV && location.search)) return;
  parodyta = siandien;
  if (d) lenta(d, siandien);
  renginiai(siandien);
  svarbu(siandien);
}
