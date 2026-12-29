// Menu se notification ka text banata hai
const DAY = ['Itwar', 'Peer', 'Mangal', 'Budh', 'Jumerat', 'Jumma', 'Sanichar'];
const OCC = { dawat: 'Mehmaan, dawat', fitr: 'Eid ul Fitr', adha: 'Bakra Eid', ramzan: 'Ramzan', khushi: 'Khushi ka din' };
const MEAL = { nashta: 'Nashta', dopahar: 'Dopahar', raat: 'Raat', meetha: 'Meetha' };
/** India ka waqt */
export const ist = (d = new Date()) => { const x = new Date(d.getTime() + 330 * 6e4); return { key: x.toISOString().slice(0, 10), hour: x.getUTCHours() + x.getUTCMinutes() / 60 }; };
export const next = k => new Date(Date.parse(k + 'T00:00Z') + 864e5).toISOString().slice(0, 10);
const dayName = k => DAY[new Date(k + 'T00:00Z').getUTCDay()];
function parts(G, k, m) {
  const items = G.dishes?.items || {}, s = G['plan-' + k.slice(0, 7)]?.days?.[k]?.[m]; if (!s) return [];
  const ok = i => items[i] && !items[i].off, one = i => i.startsWith('t:') ? { name: i.slice(2) } : ok(i) ? items[i] : null;
  const main = ok(s.id) ? items[s.id] : (s.t || items[s.id]?.name) ? { name: s.t || items[s.id].name } : null;
  return [main, ...(s.x || items[s.id]?.with || []).map(one)].filter(Boolean);
}
const lines = (G, k) => { const o = G['plan-' + k.slice(0, 7)]?.days?.[k]?.occ, lab = { ...MEAL, ...(o === 'ramzan' ? { nashta: 'Sehri', dopahar: 'Iftar' } : {}) };
  return Object.keys(MEAL).map(m => [lab[m], parts(G, k, m)]).filter(x => x[1].length).map(([l, p]) => l + ': ' + p.map(x => x.name).join(' + ')); };
const slotsOf = (G, k) => G['plan-' + k.slice(0, 7)]?.days?.[k] || {};
/** Us din dawat ya khaas mauqa hai to uska naam */
export function special(G, k) {
  const d = slotsOf(G, k), o = d.occ;
  if (o) return { dawat: 'dawat', khushi: 'khushi ka din' }[o] || OCC[o] || (!G.dishes?.occ?.[o]?.off && G.dishes?.occ?.[o]?.name) || '';
  return Object.keys(MEAL).some(m => !d[m]?.id && d[m]?.t === 'Dawat hai') ? 'dawat' : '';
}
/** Lana hai aur elaan: ek bande ki cheezein ek hi notification mein */
export function posts(B, since) {
  const g = new Map();
  for (const p of B.filter(p => !p.ok && p.ms > since).sort((a, b) => a.ms - b.ms)) {
    const id = p.from + p.k + (p.k === 'e' ? p.id : ''); if (!g.has(id)) g.set(id, { k: p.k, from: p.from, by: p.by, tag: 'b' + p.id, t: [] }); g.get(id).t.push(p.t);
  }
  return [...g.values()].map(x => ({ from: x.from, msg: { title: x.k === 'l' ? 'Kuch lana hai' : x.by ? x.by + ' ka elaan' : 'Elaan', body: (x.t.join(', ') + (x.k === 'l' && x.by ? '\n' + x.by + ' ne likha' : '')).slice(0, 600), tag: x.tag } }));
}
export function morning(G, k) {
  const L = lines(G, k); if (!L.length) return null; const sp = special(G, k);
  return { title: sp && sp !== 'Ramzan' ? `Aaj ${sp} hai` : `Aaj ${dayName(k)} ka menu`, body: L.join('\n') };
}
export function evening(G, k) {
  const n = next(k), L = lines(G, n), P = new Map(); for (const m in MEAL) for (const d of parts(G, n, m)) if (d.prep) P.set(d.name, d.prep);
  const sp = special(G, n);
  if (sp && sp !== 'Ramzan') return { title: `Kal ${sp} hai`, body: [...L, ...(P.size ? ['Aaj raat ki tayyari: ' + [...P].map(([a, b]) => `${a}: ${b}`).join(', ')] : [])].join('\n') };
  if (P.size) return { title: 'Aaj raat ye tayyari kar lo', body: [...P].map(([a, b]) => `${a}: ${b}`).join('\n') };
  return L.length ? { title: `Kal ${dayName(n)} ka menu`, body: L.join('\n') } : { title: 'Kal ka menu khali hai', body: 'App khol kar menu bana lo.' };
}
