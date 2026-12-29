/* Skriptas, kurį reikia įvykdyti dar prieš parodant puslapį, įrašomas į patį HTML.
   „Astro“ savo apdorotus <script> visada paverčia type="module", o tokie vykdomi tik perskaičius visą
   puslapį. Todėl čia modulis su visais importais surenkamas į vieną paprastą (IIFE) skriptą, kurį
   komponentas gauna kaip tekstą: import kodas from 'virtual:diena' → <script is:inline set:html={kodas} /> */
import { fileURLToPath } from 'node:url';
import { build, type Plugin, type Rolldown } from 'vite';

/** @param vardas – virtualaus modulio vardas; @param failas – skripto failas, jo `export default` tampa
    globaliu kintamuoju `globalus` */
export function iterpiamasSkriptas(vardas: string, failas: URL, globalus: string, target: string[]): Plugin {
  const id = `\0${vardas}`;
  let kurimoRezimas = false;
  return {
    name: 'iterpiamas-skriptas',
    configResolved(config) { kurimoRezimas = config.command === 'serve'; },
    resolveId(kas) { return kas === vardas ? id : undefined; },
    async load(kas) {
      if (kas !== id) return undefined;
      const rezultatas = await build({
        configFile: false,
        publicDir: false,
        logLevel: 'warn',
        mode: kurimoRezimas ? 'development' : 'production',
        define: { 'import.meta.env.DEV': String(kurimoRezimas) },
        build: { write: false, target, lib: { entry: fileURLToPath(failas), formats: ['iife'], name: globalus } },
      });
      const [skriptas] = (rezultatas as Rolldown.RolldownOutput[])[0]?.output ?? [];
      if (!skriptas) throw new Error(`Nepavyko surinkti ${failas.pathname}`);
      for (const f of skriptas.moduleIds) if (!f.startsWith('\0')) this.addWatchFile(f);
      // Skripto tekste „</script“ ar „<!--“ nutrauktų HTML žymą
      const kodas = skriptas.code.trim().replace(/<(?=\/script|!--)/gi, '\\x3C');
      return `export default ${JSON.stringify(kodas)};`;
    },
  };
}
