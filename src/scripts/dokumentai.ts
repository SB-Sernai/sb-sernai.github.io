/* Dokumentų paieška: filtruoja sąrašą vietoje, nepaiso raidžių dydžio ir lietuviškų ženklų. */
const laukas = document.getElementById('dokumento-paieska') as HTMLInputElement | null;
const nerasta = document.querySelector<HTMLElement>('[data-nerasta]');
const paprastas = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('lt');

laukas?.addEventListener('input', () => {
  const zodziai = paprastas(laukas.value).split(/\s+/).filter(Boolean);
  let rasta = 0;
  for (const grupe of document.querySelectorAll<HTMLElement>('[data-grupe]')) {
    let matoma = 0;
    for (const d of grupe.querySelectorAll<HTMLElement>('[data-dokumentas]')) {
      const t = paprastas(d.dataset['dokumentas'] ?? '');
      d.hidden = !zodziai.every((z) => t.includes(z));
      if (!d.hidden) matoma++;
    }
    grupe.hidden = matoma === 0;
    rasta += matoma;
  }
  if (nerasta) nerasta.textContent = rasta ? '' : 'Tokio dokumento neradome. Pabandykite kitą žodį.';
});
