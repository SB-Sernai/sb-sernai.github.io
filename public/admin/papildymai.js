/* Metų grafiką išsaugojus ranka, pažymima, kad duomenys nebe automatiniai, ir atnaujinama data –
   svetainėje po lentele tada nerašoma, kad duomenys gauti iš „Gargždų švaros“. */
if (window.CMS) {
  window.CMS.registerEventListener({
    name: 'preSave',
    handler: ({ entry }) => {
      if (entry.get('collection') !== 'atlieku-grafikai') return undefined;
      const siandien = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vilnius' }).format(new Date());
      return entry.get('data').set('saltinis', 'rankinis').set('atnaujinta', siandien);
    },
  });
}
