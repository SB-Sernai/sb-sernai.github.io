/* Ar paskutinis išsaugojimas publikuotas – iš viešos „GitHub“ API, be rakto: repozitorija vieša. Tik taip
   galima sužinoti ir tai, kad nauja versija nepublikuota – pačioje svetainėje tada lieka senoji.

   Be rakto leidžiama 60 užklausų per valandą iš vieno IP adreso, todėl jų kuo mažiau: publikavimo būsenai, kai viskas
   gerai, – viena, nepavykus – dar dvi priežasčiai sužinoti; planinių darbų būsenoms – viena bendra.
   https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api */
import { VIRSYTA_ANTRASTE } from './bukle.ts';

export const REPOZITORIJA = 'https://github.com/SB-Sernai/sb-sernai.github.io';
const API = 'https://api.github.com/repos/SB-Sernai/sb-sernai.github.io';

/** Nuskaito API adresą; nepavykus – meta klaidą. */
export type Imti = (kelias: string) => Promise<unknown>;

/* API versija nenurodoma: nebepalaikomos versijos užklausą „GitHub“ atmestų, o nenurodyta reiškia numatytąją */
export const imtiIsGithub: Imti = async (kelias) => {
  const r = await fetch(kelias.startsWith('https:') ? kelias : `${API}${kelias}`, {
    headers: { Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`„GitHub“ API: ${r.status}`);
  return r.json();
};

/** Tas pats adresas klausiamas tik kartą, nors jo atsakymo reikia kelioms būklės eilutėms. */
export function imtiKarta(imti: Imti): Imti {
  const atsakymai = new Map<string, Promise<unknown>>();
  return (kelias) => {
    const atsakymas = atsakymai.get(kelias) ?? imti(kelias);
    atsakymai.set(kelias, atsakymas);
    return atsakymas;
  };
}

interface Paleidimas { id: number; path: string; status: string | null; conclusion: string | null; html_url: string; updated_at: string }
interface Darbas {
  name: string; conclusion: string | null; check_run_url: string;
  steps?: { name: string; conclusion: string | null }[];
}
interface Pastaba { annotation_level: string | null; title: string | null; message: string | null }

export type Publikavimas =
  | { busena: 'publikuota' | 'vyksta'; nuoroda: string }
  | { busena: 'nepavyko'; nuoroda: string; talpa: boolean; priezastis: string };

const DARBAI = /\/(?:deploy|naktinis)\.yml(?:@|$)/;

/** Paskutiniai visų darbų paleidimai, naujausias pirmas. Priminimų darbas vykdomas kasdien, todėl tarp dviejų
    publikavimų jų būna bent septyni – 50 užtenka su didele atsarga. */
const paleidimai = async (imti: Imti): Promise<Paleidimas[]> =>
  (await imti('/actions/runs?branch=main&per_page=50') as { workflow_runs: Paleidimas[] }).workflow_runs;

/** Paskutinio publikavimo darbo baigtis. */
export async function publikavimas(imti: Imti): Promise<Publikavimas> {
  const p = (await paleidimai(imti)).find((x) => DARBAI.test(x.path));
  if (!p) throw new Error('nėra nė vieno publikavimo');
  const nuoroda = p.html_url;
  if (p.status !== 'completed') return { busena: 'vyksta', nuoroda };
  if (p.conclusion === 'success') return { busena: 'publikuota', nuoroda };

  // Raudonas gali būti ir publikuotas darbas: po publikavimo juo pranešama apie grafiko patikrą ar mažėjančią vietą.
  // Savaitinio darbo vardai – su priešdėliu: „Svetainė / Publikavimas“
  const { jobs } = await imti(`/actions/runs/${p.id}/jobs`) as { jobs: Darbas[] };
  if (jobs.some((d) => /(?:^|\/ )Publikavimas$/.test(d.name) && d.conclusion === 'success')) return { busena: 'publikuota', nuoroda };

  const nepavykes = jobs.find((d) => d.conclusion && !['success', 'skipped', 'neutral'].includes(d.conclusion));
  const nesekme = (priezastis: string, talpa = false): Publikavimas => ({ busena: 'nepavyko', nuoroda, talpa, priezastis });
  if (!nepavykes) return nesekme('publikavimo darbas nebaigtas');
  if (nepavykes.conclusion === 'cancelled') return nesekme('publikavimo darbas atšauktas');
  if (nepavykes.conclusion === 'timed_out') return nesekme('publikavimas užtruko ilgiau, nei leidžiama');
  const pastabos = await imti(`${nepavykes.check_run_url}/annotations`).catch(() => []) as Pastaba[];
  const talpa = pastabos.find((x) => x.title?.startsWith(VIRSYTA_ANTRASTE));
  if (talpa) return nesekme(talpa.message ?? '', true);
  const zingsnis = nepavykes.steps?.find((z) => z.conclusion === 'failure')?.name;
  return nesekme(`publikavimo darbe nepavyko žingsnis „${zingsnis ?? nepavykes.name}“`);
}

export interface PlaninisDarbas {
  /** Įjungtas. „GitHub“ planinius darbus išjungia po 60 dienų be pakeitimų. */
  veikia: boolean;
  ranka: boolean;
  /** Paskutinio baigto paleidimo adresas, jei jis nepavyko. */
  nepavyko?: string;
}

async function arIjungtas(imti: Imti, failas: string): Promise<PlaninisDarbas> {
  const { workflows } = await imti('/actions/workflows?per_page=100') as { workflows: { path: string; state: string }[] };
  const state = workflows.find((w) => w.path === `.github/workflows/${failas}`)?.state;
  if (!state) throw new Error(`nėra darbo ${failas}`);
  return { veikia: state === 'active', ranka: state === 'disabled_manually' };
}

export const savaitinisDarbas = (imti: Imti): Promise<PlaninisDarbas> => arIjungtas(imti, 'naktinis.yml');

/** Priminimų darbas nieko nepublikuoja, todėl jo nesėkmė matoma tik iš jo paties paleidimo. */
export async function priminimuDarbas(imti: Imti): Promise<PlaninisDarbas> {
  const [busena, visi] = await Promise.all([arIjungtas(imti, 'priminimas.yml'), paleidimai(imti)]);
  const p = visi.find((x) => /\/priminimas\.yml(?:@|$)/.test(x.path) && x.status === 'completed');
  return p && p.conclusion !== 'success' ? { ...busena, nepavyko: p.html_url } : busena;
}

/** Saugyklos dydis su istorija, baitais: API jį pateikia kilobaitais. */
export async function saugyklosDydis(imti: Imti): Promise<number> {
  return (await imti('') as { size: number }).size * 1024;
}
