import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { SVETAINE } from './src/lib/adresas.ts';
import { iterpiamasSkriptas } from './src/lib/iterpiamas-skriptas.ts';
import { STRAIPSNIO } from './src/lib/nuotraukos.ts';
import { pasalintiNenaudojamus, pranesimas } from './src/lib/publikuojami-dokumentai.ts';
import { mb } from './src/lib/bukle.ts';
import { dabartinisIrasas, papildytiBusena } from './src/lib/talpa.ts';
import { tarpai } from './src/lib/tekstas.ts';

/* Bandomajam kūrimui (tests/) turinys, viešas katalogas ir rezultatas imami iš kitur */
const bandymas = process.env.SB_BANDYMAS;

// Bendrijoje yra ir senesnių telefonų
const NARSYKLES = ['chrome100', 'edge100', 'firefox100', 'safari15', 'ios15'];

/** Tekste nurodyta, bet ištrinta nuotrauka neturi sustabdyti svetainės kūrimo. */
const praleistiDingusiasNuotraukas = {
  name: 'praleisti-dingusias-nuotraukas',
  image(node, ctx) {
    if (!ctx.fileURL || /^(?:[a-z]+:|\/)/i.test(node.url)) return;
    if (existsSync(fileURLToPath(new URL(node.url, ctx.fileURL)))) return;
    console.warn(`[turinys] ${fileURLToPath(ctx.fileURL)}: nerastas nuotraukos failas „${node.url}“ – nuotrauka nerodoma`);
    ctx.replaceNode(node, { type: 'text', value: '' });
  },
};

/** „14 d.“ ir brūkšniai tekste neišskiriami per dvi eilutes. */
const neskaidomiTarpai = {
  name: 'neskaidomi-tarpai',
  text(node, ctx) {
    const value = tarpai(node.value);
    if (value !== node.value) ctx.replaceNode(node, { type: 'text', value });
  },
};

/** Įkelti dokumentai, į kuriuos nebenurodo nė vienas puslapis, nepublikuojami. */
const tikNaudojamiDokumentai = () => {
  let viesas;
  return {
    name: 'tik-naudojami-dokumentai',
    hooks: {
      'astro:config:done': ({ config }) => { viesas = fileURLToPath(config.publicDir); },
      'astro:build:done': ({ dir }) => {
        const nenaudojami = pasalintiNenaudojamus(fileURLToPath(dir), viesas);
        if (nenaudojami.length) console.log(pranesimas(nenaudojami, Boolean(process.env.GITHUB_ACTIONS)));
      },
    },
  };
};

/** Pabaigoje – kiek vietos užima svetainė (admin/busena.json). Turi būti paskutinė: skaičiuojamas galutinis dist/.
    Ar telpa, sprendžia ne kūrimas, o scripts/talpa.mjs: kūrimui nepavykus, „Actions“ neišsaugotų nuotraukų podėlio. */
const svetainesTalpa = () => ({
  name: 'svetaines-talpa',
  hooks: {
    'astro:build:done': ({ dir }) => {
      // performance.now() – laikas nuo „Astro“ paleidimo
      const { dydziai: d } = papildytiBusena(fileURLToPath(dir), dabartinisIrasas(), performance.now() / 1000);
      console.log(`[talpa] ${mb(d.is_viso)}: nuotraukos ${mb(d.nuotraukos)}, dokumentai ${mb(d.dokumentai)}, svetainė ${mb(d.svetaine)}`);
    },
  },
});

export default defineConfig({
  site: SVETAINE,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  publicDir: process.env.SB_VIESAS ?? './public',
  ...(bandymas ? { outDir: `./.bandymai/${bandymas}`, cacheDir: `./.bandymai/podelis-${bandymas}` } : {}),
  integrations: [sitemap({ filter: (adresas) => !adresas.includes('/admin/') }), tikNaudojamiDokumentai(), svetainesTalpa()],
  // Nuotraukoms tekste (jas apdoroja pats „Astro“) – tie patys dydžiai kaip straipsnio nuotraukai
  image: { layout: 'constrained', breakpoints: STRAIPSNIO },
  markdown: {
    processor: satteri({
      mdastPlugins: [praleistiDingusiasNuotraukas, neskaidomiTarpai],
      // Angliškos kabutės lietuviškame tekste netinka – tekstas paliekamas toks, koks parašytas
      features: { smartPunctuation: false },
    }),
    syntaxHighlight: false,
  },
  devToolbar: { enabled: false },
  vite: {
    build: { target: NARSYKLES, cssTarget: NARSYKLES },
    plugins: [
      iterpiamasSkriptas('virtual:diena', new URL('./src/scripts/diena.ts', import.meta.url), 'sbDiena', NARSYKLES),
      // Administravimo langui (src/pages/admin/[skriptas].js.ts)
      iterpiamasSkriptas('virtual:rodiklis', new URL('./src/scripts/rodiklis.ts', import.meta.url), 'sbRodiklis', NARSYKLES),
      iterpiamasSkriptas('virtual:ikelimai', new URL('./src/scripts/ikelimai.ts', import.meta.url), 'sbIkelimai', NARSYKLES),
    ],
  },
});
