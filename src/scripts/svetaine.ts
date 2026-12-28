/* Visų puslapių skriptas: meniu, kopijavimas, „Facebook“, spausdinimas, datos patikslinimas. */
import { atnaujinti } from './diena.ts';

/* Meniu telefone ------------------------------------------------------------- */
const mygtukas = document.querySelector<HTMLButtonElement>('.nav-toggle');
const meniu = document.getElementById('meniu');
if (mygtukas && meniu) {
  const nustatyti = (atidarytas: boolean): void => {
    meniu.dataset['open'] = String(atidarytas);
    mygtukas.setAttribute('aria-expanded', String(atidarytas));
  };
  mygtukas.addEventListener('click', () => nustatyti(meniu.dataset['open'] !== 'true'));
  meniu.addEventListener('click', (e) => { if ((e.target as Element).closest('a')) nustatyti(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || meniu.dataset['open'] !== 'true') return;
    nustatyti(false);
    mygtukas.focus();
  });
}

/* Sąskaitos numerio kopijavimas ------------------------------------------------ */
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-kopijuoti]')) {
  const uzrasas = b.textContent ?? '';
  b.setAttribute('aria-live', 'polite');
  b.addEventListener('click', async () => {
    const elementas = document.getElementById(b.dataset['kopijuoti'] ?? '');
    if (!elementas) return;
    try {
      await navigator.clipboard.writeText((elementas.textContent ?? '').replace(/\s/g, ''));
      // Plotis užfiksuojamas, kad pasikeitus užrašui gretimas tekstas nešokteltų
      b.style.minWidth = `${b.offsetWidth}px`;
      b.textContent = 'Nukopijuota';
      setTimeout(() => { b.textContent = uzrasas; }, 2500);
    } catch {
      // Naršyklė neleido – bent pažymimas numeris, kad būtų galima nukopijuoti pačiam
      getSelection()?.selectAllChildren(elementas);
    }
  });
}

/* „Facebook“ įrašai – tik paspaudus ---------------------------------------------- */
for (const blokas of document.querySelectorAll<HTMLElement>('[data-facebook]')) {
  const rodyti = blokas.querySelector<HTMLButtonElement>('[data-facebook-rodyti]');
  rodyti?.addEventListener('click', () => {
    const remelis = document.createElement('iframe');
    remelis.className = 'fb__frame';
    remelis.title = 'Naujausi bendrijos „Facebook“ įrašai';
    const vieta = rodyti.parentElement as HTMLElement;
    const plotis = Math.max(180, Math.min(500, Math.floor(vieta.clientWidth)));
    const aukstis = Math.round(36 * parseFloat(getComputedStyle(document.documentElement).fontSize));
    remelis.src = `https://www.facebook.com/plugins/page.php?${new URLSearchParams({
      href: blokas.dataset['facebook'] ?? '', tabs: 'timeline', width: String(plotis), height: String(aukstis),
      small_header: 'true', adapt_container_width: 'true', hide_cover: 'true', locale: 'lt_LT',
    }).toString()}`;
    vieta.before(remelis);
    rodyti.remove();
    blokas.querySelector('[data-facebook-pastaba]')?.remove();
    remelis.tabIndex = -1;
    remelis.focus({ preventScroll: true });
  });
}

/* Grafikų spausdinimas: mygtukas spausdina tik savo lapą -------------------------- */
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-spausdinti]')) {
  b.addEventListener('click', () => {
    for (const lapas of document.querySelectorAll<HTMLElement>('[data-lapas]')) {
      lapas.toggleAttribute('data-spausdinamas', lapas.dataset['lapas'] === b.dataset['spausdinti']);
    }
    document.documentElement.dataset['spausdinti'] = '';
    window.print();
  });
}

/* Data ----------------------------------------------------------------------------- */
atnaujinti();
document.addEventListener('visibilitychange', () => { if (!document.hidden) atnaujinti(); });
window.addEventListener('pageshow', (e) => { if (e.persisted) atnaujinti(); });
