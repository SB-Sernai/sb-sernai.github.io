/* Svetainės būklės duomenys būklės puslapiui, administravimo langui ir „Actions“. Jokių asmens duomenų.
   Dydžiai, kūrimo trukmė ir įrašas įrašomi vėliau, kai svetainė jau sukurta (src/lib/talpa.ts). */
import { existsSync, readFileSync } from 'node:fs';
import type { APIRoute } from 'astro';
import { SIANDIEN } from '../../lib/aplinka.ts';
import { NUOTRAUKOS_PEDSAKAS, TALPOS_RIBA, arBusena, grafikoPatikra, type Busena } from '../../lib/bukle.ts';
import { arData } from '../../lib/datos.ts';
import { atliekuNustatymai, cmsVersija, grafikasPatikrintas, svetaine } from '../../lib/duomenys.ts';
import { albumai, naujienos, renginiai } from '../../lib/irasai.ts';

/** Anksčiau publikuota būklė („Actions“ ją atsisiunčia prieš kūrimą) – iš jos perimamas grafiko patikros rezultatas. */
function ankstesne(): Busena | undefined {
  const failas = process.env.SB_ANKSTESNE_BUSENA;
  if (!failas || !existsSync(failas)) return undefined;
  try {
    const b: unknown = JSON.parse(readFileSync(failas, 'utf8'));
    return arBusena(b) ? b : undefined;
  } catch {
    return undefined;
  }
}

export const GET: APIRoute = async () => {
  const [a, n, r] = [await albumai(), await naujienos(), (await renginiai()).visi];
  const { domenas_iki: iki } = svetaine();
  const { automatinis_atnaujinimas: automatika, priminimas_el_pastu: priminimai } = atliekuNustatymai();
  const busena: Busena = {
    sukurta: new Date().toISOString(),
    irasas: null,
    riba: TALPOS_RIBA,
    dydziai: { nuotraukos: 0, dokumentai: 0, svetaine: 0, is_viso: 0 },
    kiekiai: {
      albumai: a.length,
      nuotraukos: a.reduce((viso, x) => viso + x.nuotraukos.length, 0) + [...n, ...r].filter((x) => x.data.nuotrauka).length,
      dokumentai: 0,
      naujienos: n.length,
      renginiai: r.length,
    },
    nuotraukos_pedsakas: NUOTRAUKOS_PEDSAKAS,
    kurimo_trukme: 0,
    atliekos: {
      automatika,
      ...grafikoPatikra({
        // Išjungus automatiką, žingsnis pavyksta nieko nepatikrinęs
        baigtis: automatika ? process.env.SB_GRAFIKO_PATIKRA : undefined, ankstesne: ankstesne()?.atliekos, irasyta: grafikasPatikrintas(), siandien: SIANDIEN,
      }),
    },
    priminimai,
    domenas_iki: arData(iki) ? iki : null,
    cms_versija: cmsVersija(),
  };
  return new Response(JSON.stringify(busena), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
