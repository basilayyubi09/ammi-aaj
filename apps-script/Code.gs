/* Ammi aaj kaa pakaye ke: notification bhejne wala. Google Apps Script mein chalta hai.
   App kuch likhte hi isay jaga deti hai, aur ye khud bhi har 5 minute dekhta hai.
   Bahar se aayi kisi baat par bharosa nahi karta: jo bhejna hai wo khud database se padhta hai. */
const PROJ = 'ammi-aaj', APP = 'https://basilayyubi09.github.io/ammi-aaj/';
const DOCS = 'https://firestore.googleapis.com/v1/projects/' + PROJ + '/databases/%28default%29/documents/';

/** Ek baar chalao: har 5 minute wala kaam lagata hai */
function setup() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(5).create();
  console.log('Lag gaya. ' + JSON.stringify(run()));
}
function tick() { console.log(JSON.stringify(run())); }
/** App yahan dastak deti hai. 10 second rukta hai taake "Wapas lo" ka waqt mile. */
function doPost() {
  const c = CacheService.getScriptCache(), k = 'n' + ist().key, n = +(c.get(k) || 0);
  if (c.get('w') || n > 500) return ContentService.createTextOutput('ok');
  c.put('w', '1', 30); c.put(k, String(n + 1), 21600);
  Utilities.sleep(10000); c.remove('w'); run();
  return ContentService.createTextOutput('ok');
}
function doGet() { return ContentService.createTextOutput('Chal raha hai'); }

/* Firestore */
const opt = (method, body) => Object.assign({ method, muteHttpExceptions: true, contentType: 'application/json', headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': PROJ } }, body ? { payload: JSON.stringify(body) } : {});
function call(url, method, body, miss) {
  const r = UrlFetchApp.fetch(url, opt(method, body)), c = r.getResponseCode();
  if (c === 404 && miss) return null; if (c >= 300) throw new Error(method + ' ' + url.split('/documents/')[1] + ' ' + c + ' ' + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText() || '{}');
}
const dec = v => 'mapValue' in v ? fields(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values || []).map(dec) : 'integerValue' in v ? +v.integerValue : 'timestampValue' in v ? Date.parse(v.timestampValue) : 'nullValue' in v ? null : Object.values(v)[0];
const fields = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, dec(v)]));
const enc = v => v === null ? { nullValue: null } : typeof v === 'string' ? { stringValue: v } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : { mapValue: { fields: encF(v) } };
const encF = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
function all(col) {
  const out = []; let p = '';
  do { const r = call(DOCS + col + '?pageSize=300' + (p ? '&pageToken=' + encodeURIComponent(p) : ''), 'get'); (r.documents || []).forEach(d => out.push(Object.assign(fields(d.fields), { id: d.name.split('/').pop() }))); p = r.nextPageToken; } while (p);
  return out;
}
const save = (path, o) => call(DOCS + path + '?' + Object.keys(o).map(k => 'updateMask.fieldPaths=' + k).join('&'), 'patch', { fields: encF(o) });
const drop = path => call(DOCS + path, 'delete', null, true);

let LOG;
/* jis phone par Urdu chuni hai usay Urdu mein */
const inLang = (d, m, own) => (d.noti || {}).lang === 'ur' ? Object.assign({}, m, { title: UR.ur(m.title), body: UR.ur(m.body, own) }) : m;
function push(list, msg, own) {
  const L = list.filter(d => d.tok); if (!L.length) { LOG.push(msg.title + ': kisi phone par chalu nahi'); return false; }
  const R = UrlFetchApp.fetchAll(L.map(d => Object.assign(opt('post', { message: { token: d.tok, data: Object.assign({ url: APP }, inLang(d, msg, own)), webpush: { headers: { Urgency: 'high', TTL: '10800' } } } }), { url: 'https://fcm.googleapis.com/v1/projects/' + PROJ + '/messages:send' })));
  let ok = 0; R.forEach((r, i) => { const c = r.getResponseCode(); if (c < 300) ok++; else if (c === 404) save('devices/' + L[i].id, { tok: null }); else LOG.push(c + ' ' + r.getContentText().slice(0, 300)); });
  LOG.push(msg.title + ': ' + ok + ' gayi, ' + (L.length - ok) + ' nahi gayi'); return true;
}

function run() {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return ['doosra chal raha hai'];
  LOG = [];
  try {
    const { key, hour } = ist(), kind = hour >= 6.5 && hour < 11 ? 'm' : hour >= 19 && hour < 23 ? 't' : '', now = Date.now();
    const devs = all('devices'); devs.forEach(d => UR.raw(d.name));
    const sent = fields((call(DOCS + 'sys/sent', 'get', null, true) || {}).fields);
    let G0; const menu = () => G0 = G0 || Object.fromEntries(all('ghar').map(d => [d.id, d]));
    /* subah aaj ka menu, raat ko kal ki tayyari: din mein ek baar */
    if (kind && sent[kind] !== key) {
      const msg = kind === 'm' ? morning(menu(), key) : evening(menu(), key);
      if (msg && push(devs.filter(d => d.ok && (d.noti || {})[kind] !== false), msg)) save('sys/sent', { [kind]: key });
    }
    /* dawat aur khaas din: lagane wale ke siwa sab ko */
    const told = sent.notes || {}, keep = {};
    for (const n of all('notices')) {
      if (n.day < key) { drop('notices/' + n.id); continue; }
      keep[n.id] = told[n.id] || 0; if (n.at <= keep[n.id]) continue;
      if (special(menu(), n.day)) push(devs.filter(d => d.ok && d.id !== n.from && (d.noti || {}).d !== false), { title: n.title, body: n.body, tag: n.id });
      keep[n.id] = n.at;
    }
    if (JSON.stringify(keep) !== JSON.stringify(told)) save('sys/sent', { notes: keep });
    /* lana hai aur elaan */
    const B = all('board').map(p => Object.assign(p, { ms: p.at || 0 })), upto = sent.board || 0, top = Math.max(upto, ...B.map(p => p.ms));
    for (const x of posts(B, upto)) push(devs.filter(d => d.ok && d.id !== x.from && (d.noti || {}).b !== false), x.msg, x.msg.title !== 'Kuch lana hai');
    if (top > upto) save('sys/sent', { board: top });
    for (const p of B) if (now - p.ms > (p.k === 'e' ? 3 : p.ok ? 10 : 1e4) * 864e5) drop('board/' + p.id);
    /* naya phone: sirf admin ko */
    const asked = sent.asked || [], fresh = devs.filter(d => !d.ok && !d.blocked && !asked.includes(d.id));
    if (fresh.length && push(devs.filter(d => d.admin), { title: 'Naya phone access maang raha hai', body: fresh.map(d => String(d.name || d.ua || 'Naam nahi likha').slice(0, 40)).join(', ') + '. Kholo aur accept karo.', tag: 'naya' })) save('sys/sent', { asked: asked.concat(fresh.map(d => d.id)).slice(-200) });
    return LOG;
  } finally { lock.releaseLock(); }
}

// Menu se notification ka text banata hai
const DAY = ['Itwar', 'Peer', 'Mangal', 'Budh', 'Jumerat', 'Jumma', 'Sanichar'];
const OCC = { dawat: 'Mehmaan, dawat', fitr: 'Eid ul Fitr', adha: 'Bakra Eid', ramzan: 'Ramzan', khushi: 'Khushi ka din' };
const MEAL = { nashta: 'Nashta', dopahar: 'Dopahar', raat: 'Raat', meetha: 'Meetha' };
/** India ka waqt */
const ist = (d = new Date()) => { const x = new Date(d.getTime() + 330 * 6e4); return { key: x.toISOString().slice(0, 10), hour: x.getUTCHours() + x.getUTCMinutes() / 60 }; };
const next = k => new Date(Date.parse(k + 'T00:00Z') + 864e5).toISOString().slice(0, 10);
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
function special(G, k) {
  const d = slotsOf(G, k), o = d.occ;
  if (o) return { dawat: 'dawat', khushi: 'khushi ka din' }[o] || OCC[o] || (!G.dishes?.occ?.[o]?.off && G.dishes?.occ?.[o]?.name) || '';
  return Object.keys(MEAL).some(m => !d[m]?.id && d[m]?.t === 'Dawat hai') ? 'dawat' : '';
}
/** Lana hai aur elaan: ek bande ki cheezein ek hi notification mein */
function posts(B, since) {
  const g = new Map();
  for (const p of B.filter(p => !p.ok && p.ms > since).sort((a, b) => a.ms - b.ms)) {
    const id = p.from + p.k + (p.k === 'e' ? p.id : ''); if (!g.has(id)) g.set(id, { k: p.k, from: p.from, by: p.by, tag: 'b' + p.id, t: [] }); g.get(id).t.push(p.t);
  }
  return [...g.values()].map(x => ({ from: x.from, msg: { title: x.k === 'l' ? 'Kuch lana hai' : x.by ? x.by + ' ka elaan' : 'Elaan', body: (x.t.join(', ') + (x.k === 'l' && x.by ? '\n' + x.by + ' ne likha' : '')).slice(0, 600), tag: x.tag } }));
}
function morning(G, k) {
  const L = lines(G, k); if (!L.length) return null; const sp = special(G, k);
  return { title: sp && sp !== 'Ramzan' ? `Aaj ${sp} hai` : `Aaj ${dayName(k)} ka menu`, body: L.join('\n') };
}
function evening(G, k) {
  const n = next(k), L = lines(G, n), P = new Map(); for (const m in MEAL) for (const d of parts(G, n, m)) if (d.prep) P.set(d.name, d.prep);
  const sp = special(G, n);
  if (sp && sp !== 'Ramzan') return { title: `Kal ${sp} hai`, body: [...L, ...(P.size ? ['Aaj raat ki tayyari: ' + [...P].map(([a, b]) => `${a}: ${b}`).join(', ')] : [])].join('\n') };
  if (P.size) return { title: 'Aaj raat ye tayyari kar lo', body: [...P].map(([a, b]) => `${a}: ${b}`).join('\n') };
  return L.length ? { title: `Kal ${dayName(n)} ka menu`, body: L.join('\n') } : { title: 'Kal ka menu khali hai', body: 'App khol kar menu bana lo.' };
}
