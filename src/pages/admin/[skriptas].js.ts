/* Administravimo lango papildymai, surinkti iš src/scripts/: /admin/rodiklis.js.
   Pats langas (public/admin/index.html) yra paprastas failas, todėl skriptai pateikiami pastoviais adresais. */
import type { APIRoute } from 'astro';
import rodiklis from 'virtual:rodiklis';

export const getStaticPaths = () => [
  { params: { skriptas: 'rodiklis' }, props: { kodas: rodiklis } },
];
export const GET: APIRoute<{ kodas: string }> = ({ props }) =>
  new Response(props.kodas, { headers: { 'Content-Type': 'text/javascript; charset=utf-8' } });
