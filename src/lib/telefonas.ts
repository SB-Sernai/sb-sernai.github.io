/* Telefono numerių tvarkymas pagal naują numeracijos tvarką: numeriai rašomi su 0 arba +370,
   pradinis 8 nebenaudojamas. Kad ir kaip numerį įvestų administratorius, rodoma vienodai. */

export interface Telefonas {
  /** Kaip rodyti lankytojui. */
  rodomas: string;
  /** Nuorodos adresas arba null, jei numerio formatas neatpažintas. */
  nuoroda: string | null;
}

/** Miesto kodo ilgis (be pradinio 0): Vilnius 5, didieji miestai 37/41/45/46, kiti – trys skaitmenys. */
function kodoIlgis(numeris: string): number {
  if (numeris.startsWith('5')) return 1;
  if (/^(37|41|45|46)/.test(numeris)) return 2;
  return 3;
}

export function telefonas(ivestas: string): Telefonas {
  const rodomas = ivestas.trim();
  // Leidžiami tik skaitmenys ir įprasti skyrikliai; „(8 46)“ – taip pat
  if (!/^\+?[\d\s().\-–/]+$/.test(rodomas)) return { rodomas, nuoroda: null };
  const skaitmenys = rodomas.replace(/\D/g, '');
  const m = /^(?:00370|370|0|8)(\d{8})$/.exec(skaitmenys);
  const numeris = m?.[1];
  // Lietuvos numeriai prasideda 3–9; „0“ ir „1“ po kodo nebūna
  if (!numeris || !/^[3-9]/.test(numeris)) return { rodomas, nuoroda: null };
  if (rodomas.startsWith('+') && !skaitmenys.startsWith('370')) return { rodomas, nuoroda: null };
  const n = kodoIlgis(numeris);
  return { rodomas: `0 ${numeris.slice(0, n)} ${numeris.slice(n)}`, nuoroda: `tel:+370${numeris}` };
}
