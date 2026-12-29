/* Atliekų grafiko logika: dienų sąrašo skaitymas, artimiausias išvežimas, lentelės stulpeliai. */
import {
  MENESIU_RAKTAI, dienaKada, didzioji, dienuMenesyje, isoData, menesioDiena, pridetiDienu,
  type Iso,
} from './datos.ts';

export interface Rusis {
  id: string;
  /** Pavadinimas lentelės antraštėje. */
  pavadinimas: string;
  /** Trumpas pavadinimas telefone. */
  trumpas: string;
  /** Pavadinimas savaitės lentoje ir sakiniuose. */
  zymoje: string;
}

/** Rūšies id → visų turimų metų išvežimo datos didėjančia tvarka. */
export type IsvezimoDatos = Record<string, Iso[]>;

/** mėnesio raktas → rūšies id → „2, 16, 30“ */
export type MetuMenesiai = Record<string, Record<string, unknown> | null | undefined>;

export const GRAFIKO_NERA = 'Vėlesnis grafikas dar nepaskelbtas';
/** Kiek dienų į priekį ieškoma artimiausio išvežimo. */
export const IESKOTI_DIENU = 60;

/** Atlaidžiai perskaito dienų sąrašą: skirtukai – kablelis, kabliataškis ar tarpas.
    Kas nėra to mėnesio diena, praleidžiama ir grąžinama tarp klaidų. */
export function skaitytiDienas(
  reiksme: unknown, metai: number, menuo: number,
): { dienos: number[]; klaidos: string[] } {
  const klaidos: string[] = [];
  const dienos = new Set<number>();
  if (reiksme === null || reiksme === undefined) return { dienos: [], klaidos };
  const riba = dienuMenesyje(metai, menuo);
  for (const dalis of String(reiksme).split(/[,;\s]+/)) {
    if (dalis === '') continue;
    const n = /^\d{1,2}$/.test(dalis) ? Number(dalis) : 0;
    if (n >= 1 && n <= riba) dienos.add(n);
    else klaidos.push(dalis);
  }
  return { dienos: [...dienos].sort((a, b) => a - b), klaidos };
}

/** Vienų metų failą paverčia rūšių datomis. */
export function metuDatos(
  metai: number, menesiai: MetuMenesiai, rusys: readonly Pick<Rusis, 'id'>[],
  ispeti: (zinute: string) => void = () => {},
): IsvezimoDatos {
  const datos: IsvezimoDatos = Object.fromEntries(rusys.map((r) => [r.id, []]));
  MENESIU_RAKTAI.forEach((raktas, i) => {
    for (const { id } of rusys) {
      const { dienos, klaidos } = skaitytiDienas(menesiai[raktas]?.[id], metai, i + 1);
      datos[id]?.push(...dienos.map((d) => isoData(metai, i + 1, d)));
      if (klaidos.length) {
        ispeti(`atliekų grafikas ${metai}, ${raktas}, ${id}: praleista „${klaidos.join('“, „')}“ – tokios dienos nėra`);
      }
    }
  });
  return datos;
}

/** Metų failai → kiekvienų metų datos. Failas be metų ir antras tų pačių metų failas praleidžiami. */
export function metuGrafikai<T extends { id: string; metai?: number | undefined; menesiai: MetuMenesiai }>(
  failai: readonly T[], rusys: readonly Pick<Rusis, 'id'>[], ispeti: (zinute: string) => void = () => {},
): (T & { metai: number; datos: IsvezimoDatos })[] {
  const pagalMetus = new Map<number, T & { metai: number; datos: IsvezimoDatos }>();
  for (const f of [...failai].sort((a, b) => a.id.localeCompare(b.id))) {
    const { id, metai, menesiai } = f;
    if (!metai) ispeti(`atlieku-grafikai/${id}: nenurodyti metai – grafikas nerodomas`);
    else if (pagalMetus.has(metai)) ispeti(`atlieku-grafikai/${id}: ${metai} m. grafikas įvestas du kartus – naudojamas pirmasis`);
    else pagalMetus.set(metai, { ...f, metai, datos: metuDatos(metai, menesiai, rusys, ispeti) });
  }
  return [...pagalMetus.values()].sort((a, b) => a.metai - b.metai);
}

/** Sujungia kelių metų datas į vieną rikiuotą sąrašą. */
export function sujungti(dalys: readonly IsvezimoDatos[]): IsvezimoDatos {
  const visos: IsvezimoDatos = {};
  for (const dalis of dalys) {
    for (const [id, datos] of Object.entries(dalis)) (visos[id] ??= []).push(...datos);
  }
  for (const id of Object.keys(visos)) visos[id] = [...new Set(visos[id])].sort();
  return visos;
}

/** Tą dieną vežamos rūšys (nustatyta rūšių tvarka). */
export function isvezimai<R extends Pick<Rusis, 'id'>>(datos: IsvezimoDatos, rusys: readonly R[], iso: Iso): R[] {
  return rusys.filter((r) => datos[r.id]?.includes(iso));
}

export function artimiausias<R extends Pick<Rusis, 'id'>>(
  datos: IsvezimoDatos, rusys: readonly R[], siandien: Iso, riba: number = IESKOTI_DIENU,
): { data: Iso; rusys: R[] } | null {
  for (let n = 0; n <= riba; n++) {
    const data = pridetiDienu(siandien, n);
    const vezamos = isvezimai(datos, rusys, data);
    if (vezamos.length) return { data, rusys: vezamos };
  }
  return null;
}

/** „Trečiadienį, liepos 29 d. – žaliosios atliekos“ */
export function artimiausioSakinys(
  datos: IsvezimoDatos, rusys: readonly Pick<Rusis, 'id' | 'zymoje'>[], siandien: Iso,
): string {
  const kitas = artimiausias(datos, rusys, siandien);
  if (!kitas) return GRAFIKO_NERA;
  const kada = kitas.data === siandien ? 'Šiandien'
    : kitas.data === pridetiDienu(siandien, 1) ? 'Rytoj'
    : didzioji(dienaKada(kitas.data));
  const kas = kitas.rusys.map((r) => r.zymoje.toLocaleLowerCase('lt')).join(', ');
  return `${kada}, ${menesioDiena(kitas.data)}\u00a0– ${kas}`;
}

export interface Stulpelis {
  rusys: Rusis[];
  /** 12 mėnesių: to mėnesio datos. */
  menesiai: Iso[][];
}

/** Lentelės stulpeliai: rūšys, kurių datos visus metus sutampa, rodomos viename stulpelyje. */
export function stulpeliai(metai: number, datos: IsvezimoDatos, rusys: readonly Rusis[]): Stulpelis[] {
  const pagalDatas = new Map<string, Stulpelis>();
  for (const rusis of rusys) {
    const metu = (datos[rusis.id] ?? []).filter((d) => d.startsWith(`${metai}-`));
    // Rūšys be nė vienos datos nejungiamos – kitaip tuščios susilietų į vieną stulpelį
    const raktas = metu.length ? metu.join() : `tuscia:${rusis.id}`;
    const esamas = pagalDatas.get(raktas);
    if (esamas) esamas.rusys.push(rusis);
    else {
      pagalDatas.set(raktas, {
        rusys: [rusis],
        menesiai: Array.from({ length: 12 }, (_, i) => metu.filter((d) => Number(d.slice(5, 7)) === i + 1)),
      });
    }
  }
  return [...pagalDatas.values()];
}

/** Stulpelio antraštė: „Komunalinės, plastikas-popierius“. */
export function stulpelioPavadinimas(rusys: readonly Rusis[], raktas: 'pavadinimas' | 'trumpas'): string {
  return rusys.map((r, i) => (i ? r[raktas].toLocaleLowerCase('lt') : r[raktas])).join(', ');
}

/** Data šaltinio eilutei. Automatiniam grafikui – kada jis paskutinį kartą sutikrintas su šaltiniu (duomenų
    atnaujinimas irgi yra patikra, todėl imama vėlesnė data). Ranka tvarkomam – kada pakeisti duomenys. */
export function grafikoData(
  grafikai: readonly { automatinis: boolean; atnaujinta: Iso | undefined }[],
  { automatika, patikrinta }: { automatika: boolean; patikrinta: Iso | undefined },
): { etikete: string; data: Iso } | null {
  const automatiniai = automatika ? grafikai.filter((g) => g.automatinis) : [];
  const datos = (automatiniai.length ? automatiniai : grafikai).map((g) => g.atnaujinta);
  if (automatiniai.length) datos.push(patikrinta);
  const data = datos.filter((d) => d !== undefined).sort().at(-1);
  return data ? { etikete: automatiniai.length ? 'Grafikas patikrintas' : 'Duomenys atnaujinti', data } : null;
}
