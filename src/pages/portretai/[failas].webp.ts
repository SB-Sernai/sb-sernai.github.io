/* Sumažintos ir apkarpytos žmonių nuotraukos Kontaktų puslapiui (src/lib/portretai.ts). */
import type { APIRoute } from 'astro';
import { visiPortretai, type Dydis } from '../../lib/portretai.ts';

export const getStaticPaths = async () =>
  (await visiPortretai()).map(({ vardas, duomenys }) => ({ params: { failas: vardas }, props: { duomenys } }));
export const GET: APIRoute<Pick<Dydis, 'duomenys'>> = ({ props }) =>
  new Response(props.duomenys, { headers: { 'Content-Type': 'image/webp' } });
