/* Online menu: sab phones mein ek hi menu, super admin ki ijazat, ghanti aur notification */
(() => {
const cfg = window.AMMI_CONFIG || {};
if (!cfg.firebase?.apiKey) return;

const UR = window.UR || { on: false, ur: x => x, ro: x => x, raw() {} }, U = t => UR.on ? UR.ur(t) : t;
const $ = i => document.getElementById(i);
const TS = () => firebase.firestore.FieldValue.serverTimestamp();
let H, fs, auth, admin = false, myId = '', mine = {}, list = [], notes = null, resolve = null, sheet = '', unDev = null, unList = null, unNote = null, posts = null, unPost = null, logs = null, unLog = null;
const asked = new Set();
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const kind = isIos ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Computer';
const INP = 'display:block;width:100%;font:500 16px Figtree,sans-serif;min-height:48px;padding:12px 14px;border:1.5px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink)';
const link = (c, t) => `<button data-c="${c}" style="width:100%;margin-top:14px;color:var(--link)">${t}</button>`;

/* bhejne wale ko jagao: wo khud database dekh kar sab ko notification bhejta hai */
const wake = () => { if (cfg.wake) fetch(cfg.wake, { method: 'POST', mode: 'no-cors', keepalive: true }).catch(() => {}); };

/* darwaza: link khola, request khud chali gayi, admin ne haan ki, bas */
let screen = '';
const box = (n, h) => { if (screen === n) return; screen = n; document.body.classList.add('gate'); $('main').innerHTML = `<div class="box" style="margin-top:20px">${h}</div>`; };
const gateIos = () => box('ios', `<h2>Pehle app phone mein lagao</h2><p style="margin:8px 0 0">Neeche Share ka button dabao, phir "Add to Home Screen" chuno. Uske baad Home Screen se app kholo aur apna naam likho.</p>${link('here', 'Bina lagaye yahin chalao')}${link('adm', 'Main admin hoon')}`);
/* bina naam ke request nahi jati */
const gateAsk = () => box('ask', `<h2>Ammi aaj kaa pakaye ke</h2><p style="margin:8px 0 14px">Apna naam likho, phir request admin ke paas jayegi.</p><label for="gn">Aap ka naam</label><input type="text" id="gn" maxlength="40" autocomplete="name"><button class="btn" data-c="go">Access maango</button>${link('adm', 'Main admin hoon')}`);
const gateWait = () => mine.blocked ? box('no', '<h2>Ijazat nahi mili</h2><p style="margin-top:8px">Admin ne is phone ko access nahi diya hai.</p>')
  : box('wait' + (mine.name ? 1 : 0), `<h2>Request chali gayi</h2><p style="margin:8px 0 14px">Admin haan karega to menu yahin khul jayega. Dobara kabhi nahi poochega.</p>${mine.name ? `<p><strong>${H.esc(mine.name)}</strong></p>`
    : '<label for="gn">Apna naam likh do, taake admin pehchan le</label><input type="text" id="gn" maxlength="40" autocomplete="name"><button class="btn" data-c="nm">Naam bhejo</button>'}${link('adm', 'Main admin hoon')}`);
const gateAdmin = () => box('adm', `<h2>Admin login</h2><form id="af" style="margin-top:12px"><label for="ae">Email</label><input type="email" id="ae" autocomplete="username" style="${INP}">
  <label for="ap" style="margin-top:12px">Password</label><input type="password" id="ap" autocomplete="current-password" style="${INP}"><button class="btn">Login</button></form>${link('back', 'Wapas')}`);
const fail = e => H.toast({ 'auth/network-request-failed': 'Internet nahi hai. Dobara karo.', 'auth/invalid-credential': 'Email ya password galat hai', 'auth/wrong-password': 'Email ya password galat hai', 'auth/user-not-found': 'Email ya password galat hai', 'auth/too-many-requests': 'Bahut baar koshish hui. Thodi der baad karo.', 'permission-denied': 'Is kaam ki ijazat nahi hai' }[e?.code] || 'Nahi hua. Internet dekh kar dobara karo.');

async function request(name) {
  box('load', '<p>Khul raha hai…</p>');
  try {
    const u = auth.currentUser || (await auth.signInAnonymously()).user;
    store.set('ammi-anon', u.uid);
    await fs.doc('devices/' + u.uid).set({ name, ok: false, ua: kind, at: TS() }); wake();
  } catch (e) { fail(e); gateAsk(); }
}
function gate() {
  if (isIos && !standalone() && !sessionStorage.getItem('ammi-here')) return gateIos();
  gateAsk();
}

/* page jis tarah database maangta hai, waise Firestore ko pesh karo */
const canWrite = () => admin || mine.w !== false;
const db = {
  doc(p) {
    const r = fs.doc(p), put = d => {
      if (!canWrite()) return Promise.reject({ code: 'invalid_argument' });
      /* internet na ho to phone mein rakh leta hai, baad mein khud bhej deta hai */
      r.set(JSON.parse(JSON.stringify(d)), { merge: true }).catch(fail);
      return Promise.resolve();
    };
    return { set: put, update: put };
  },
  collection: c => ({
    onSnapshot(next, err) {
      let seeding = false;
      return fs.collection(c).onSnapshot({ includeMetadataChanges: true }, async s => {
        if (s.empty && !s.metadata.fromCache && admin && !seeding) {
          seeding = true;
          try { const d = await H.local(), b = fs.batch(); for (const id in d) if (/^(dishes|plan-\d{4}-\d{2})$/.test(id)) b.set(fs.doc(c + '/' + id), d[id]); await b.commit(); H.toast('Menu online chala gaya'); } catch (e) { fail(e); }
          return;
        }
        if (s.empty && s.metadata.fromCache) return;
        next({ docs: s.docs.map(d => ({ id: d.id, data: () => d.data() })), metadata: { fromCache: false } });
      }, err);
    }
  })
};

const BELL = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10zM10 20a2.200 2.200 0 0 0 4 0"/></svg>'.replace(/\.(\d)00/g, '.$1');
const ms = a => a?.toMillis ? a.toMillis() : typeof a === 'number' ? a : Date.now();
function enter() {
  screen = ''; document.body.classList.remove('gate');
  if (!$('bell')) {
    const g = document.createElement('button'); g.id = 'bell'; g.dataset.c = 'bell'; g.setAttribute('aria-label', 'Notification'); g.innerHTML = BELL + '<b id="bn" hidden></b>';
    $('bhejo').before(g); $('bhejo').lastChild.textContent = ''; $('bhejo').setAttribute('aria-label', 'WhatsApp pe bhejo');
  }
  unNote ??= fs.collection('notices').orderBy('at', 'desc').limit(30).onSnapshot(s => {
    const old = notes && new Set(notes.map(n => n.id + ms(n.at)));
    notes = s.docs.map(d => ({ id: d.id, ...d.data() })); notes.forEach(n => UR.raw(n.by));
    if (old) { const n = notes.find(n => n.from !== myId && !old.has(n.id + ms(n.at))); if (n && sheet !== 'bell') H.toast(n.title); }
    badge(); if (sheet === 'bell') bell();
  }, () => {});
  unPost ??= fs.collection('board').orderBy('at', 'desc').limit(80).onSnapshot(s => {
    const old = posts && new Set(posts.map(p => p.id));
    posts = s.docs.map(d => ({ id: d.id, ...d.data() })); posts.forEach(p => { UR.raw(p.by); UR.raw(p.okBy); });
    if (old) { const n = groups(posts.filter(p => !old.has(p.id) && p.from !== myId && !p.ok))[0]; if (n) H.toast(n.title + ': ' + n.body); }
    badge(); H.draw(); if (sheet === 'lana') lanaList(); else if (sheet === 'bell') bell();
  }, () => { unPost = null; });
  unLog ??= fs.collection('log').orderBy('at', 'desc').limit(200).onSnapshot(s => {
    logs = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => ms(b.at) - ms(a.at)); logs.forEach(x => UR.raw(x.by));
    H.draw(); if (sheet === 'log') hist();
  }, () => { unLog = null; });
  /* 60 din se purani baatein admin ka phone saaf karta hai */
  if (admin && !cleaned) { cleaned = true; fs.collection('log').where('at', '<', new Date(Date.now() - 60 * 864e5)).limit(200).get().then(s => s.docs.forEach(d => d.ref.delete())).catch(() => {}); }
  badge(); autoPush();
  /* notification bhi isi zubaan mein aaye */
  const z = UR.on ? 'ur' : ''; if ((mine.noti?.lang || '') !== z) { const n = { ...mine.noti, lang: z }; mine = { ...mine, noti: n }; saveMine({ noti: n }).catch(() => {}); }
  if (resolve) { resolve(db); resolve = null; }
  /* jis phone ka naam nahi, us se app khulte hi naam poocho: warna pata nahi chalega kis ne kya kiya */
  if (!admin && noName() && !naamPoocha) { naamPoocha = true; setTimeout(() => { if (noName() && !$('dlg').open) C.nb({ dataset: { nudge: 1 } }); }, 900); }
}
let naamPoocha = false;

/* lana hai aur elaan: jis phone ko access mila hai wo likh sakta hai, chahe menu badalne ki ijazat na ho */
const canPost = () => admin || mine.ok === true;
const myName = () => admin ? mine.name || 'Admin' : mine.name || '';
const noName = () => !mine.name || mine.name === 'Admin';
const open_ = () => (posts || []).filter(p => p.k === 'l' && !p.ok).reverse();
const elaans = () => (posts || []).filter(p => p.k === 'e' && Date.now() - ms(p.at) < 1728e5);
/* ek saath likhi cheezein ek khabar */
function groups(L) {
  const G = [];
  for (const p of L) { const g = G.at(-1); if (g && p.k === 'l' && g.k === 'l' && g.from === p.from && Math.abs(g.at - ms(p.at)) < 12e4) g.t.unshift(p.t); else G.push({ k: p.k, from: p.from, by: p.by, at: ms(p.at), t: [p.t] }); }
  return G.map(g => ({ ...g, title: g.k === 'l' ? 'Kuch lana hai' : g.by ? g.by + ' ka elaan' : 'Elaan', body: g.t.join(', ') }));
}
const TICK = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12 4 4 8-8"/></svg>';
const lrow = p => `<button class="lr${p.ok ? ' ok' : ''}" data-c="${p.ok ? 'pr' : 'pd'}" data-id="${H.esc(p.id)}" aria-label="${H.esc(p.t)}, ${p.ok ? 'phir se lana hai' : 'aa gaya'}"><i>${TICK}</i><span>${H.esc(p.t)}${p.ok ? (p.okBy ? `<small>${H.esc(p.okBy)} laya</small>` : '') : p.by ? `<small>${H.esc(p.by)}</small>` : ''}</span></button>`;
const lrowX = p => admin || p.from === myId ? `<div class="lx">${lrow(p)}<button data-c="py" data-id="${H.esc(p.id)}" aria-label="${H.esc(p.t)} list se hatao">×</button></div>` : lrow(p);
const nameBox = () => noName() ? '<label for="pn">Aap ka naam (sirf ek baar)</label><input type="text" id="pn" maxlength="40" autocomplete="name">' : '';
const COMMON = ['Doodh', 'Dahi', 'Anda', 'Pav', 'Pyaz', 'Tamatar', 'Aloo', 'Hara dhaniya', 'Hara mircha', 'Nimbu', 'Adrak', 'Lasun', 'Gosht', 'Chicken', 'Kheema', 'Tel', 'Atta', 'Chawal', 'Shakkar', 'Chai patti'];
let pick = [];
function lanaList() {
  const L = open_(), D = (posts || []).filter(p => p.k === 'l' && p.ok).slice(0, 12), W = canPost();
  $('bl').innerHTML = (L.length ? `<div class="lb">Ye lana hai (${L.length})</div>${W ? '<p style="color:var(--soft)">Jo aa jaye us par dabao.</p>' : ''}${L.map(lrowX).join('')}<div class="row"><a class="btn two" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(U('*Ye lana hai*\n' + L.map(p => '- ' + p.t).join('\n')))}">List WhatsApp pe bhejo</a></div>` : '')
    + (D.length ? `<div class="lb">Aa gaya</div>${D.map(lrowX).join('')}` : '');
}
function lana() {
  sheet = 'lana'; pick = [];
  H.open('Kya lana hai?', (canPost() ? `<input type="text" id="pi" maxlength="300" placeholder="Doodh 2 litre, pav, dhaniya" aria-label="Kya lana hai, likho" autocomplete="off"><div class="chips wrap">${COMMON.map(t => `<button data-c="pt" data-v="${t}" aria-pressed="false">${t}</button>`).join('')}</div>${nameBox()}<button class="btn" data-c="ps" style="width:100%;margin-top:14px">Sab ko batao</button>` : '') + '<div id="bl"></div>');
  lanaList();
}
function elaan() {
  sheet = 'elaan';
  H.open('Elaan', `<textarea id="pe" rows="3" maxlength="200" placeholder="Jaise: Kal subah 8 baje sab tayyar rehna" aria-label="Elaan likho"></textarea><div class="chips wrap">${['Mehmaan aa rahe hain', 'Aaj khana mat banana', 'Aaj khana bahar se aayega'].map(t => `<button data-c="pf" data-v="${t}">${t}</button>`).join('')}</div>${nameBox()}<button class="btn" data-c="pg" style="width:100%;margin-top:14px">Sab ko batao</button>`);
  $('pe').focus();
}
function post(k, T, done) {
  if (!canPost()) return;
  const v = $('pn')?.value.trim().slice(0, 40), b = fs.batch(), ids = [];
  if (v) { mine = { ...mine, name: v }; saveMine({ name: v }).catch(fail); }
  for (const [i, t] of T.entries()) { const r = fs.doc('board/' + Date.now().toString(36) + String.fromCharCode(97 + i) + Math.random().toString(36).slice(2, 9)); ids.push(r); b.set(r, { k, t, by: myName(), from: myId, at: TS(), ok: false }); }
  b.commit().then(wake).catch(fail); H.close();
  const w = (k === 'l' ? 'Lana hai: ' : 'Elaan: ') + T.join(', '); log(k, w);
  H.toast(done, () => { ids.forEach(r => r.delete().catch(fail)); log(k, k === 'l' ? 'Wapas liya: ' + T.join(', ') : 'Elaan hataya: ' + T[0]); });
}
const tick = (id, ok) => { if (!canPost()) return; const p = posts.find(x => x.id === id); if (p) log('l', (ok ? 'Aa gaya: ' : 'Phir se lana hai: ') + p.t); return fs.doc('board/' + id).set({ ok, okBy: myName() }, { merge: true }).catch(fail); };

/* kis ne kya kiya */
let cleaned = false, nud = false, lastLog = '', lastAt = 0, lf = { who: '', k: '' };
function log(k, t) {
  if (!t || !(k === 'l' || k === 'e' ? canPost() : canWrite()) || (t === lastLog && Date.now() - lastAt < 6e5)) return;
  lastLog = t; lastAt = Date.now();
  fs.doc('log/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9)).set({ k, t: t.slice(0, 300), by: myName(), from: myId, at: TS() }).catch(() => {});
}
const KIND = [['', 'Sab kaam'], ['m', 'Menu'], ['l', 'Saman'], ['e', 'Elaan'], ['d', 'Dishes']];
const clock = t => { const d = new Date(t), h = d.getHours(); return `${h < 4 ? 'raat' : h < 12 ? 'subah' : h < 16 ? 'dopahar' : h < 19 ? 'shaam' : 'raat'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} baje`; };
const dayOf = t => { const d = new Date(t), z = new Date(), n = Math.round((new Date(z.getFullYear(), z.getMonth(), z.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return n < 1 ? 'Aaj' : n === 1 ? 'Guzra hua kal' : H.name(d); };
const hue = n => [...n].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 360, 7);
const face = n => `<b class="fc" data-raw style="background:hsl(${hue(n || '?')} 55% 36%)" aria-hidden="true">${H.esc(([...(n || '?')][0] || '?').toUpperCase())}</b>`;
const lgt = x => { const e = H.esc, m = x.k === 'e' && x.t.match(/^(Elaan(?: hataya)?: )([\s\S]*)$/); return m ? `${m[1]}<span data-raw>${e(m[2])}</span>` : e(x.t); };
function hist() {
  const e = H.esc, first = sheet !== 'log'; if (first) lf = { who: '', k: '' }; sheet = 'log';
  const L = logs || [], N = [...new Set(L.map(x => x.by || 'Bina naam'))], top = $('dlg').scrollTop, typed = $('mn')?.value;
  const R = L.filter(x => (!lf.who || (x.by || 'Bina naam') === lf.who) && (!lf.k || x.k === lf.k)); let d = '';
  const ch = (f, v, t, raw) => `<button data-c="lf" data-f="${f}" data-v="${e(v)}" aria-pressed="${lf[f] === v}"${raw ? ' data-raw' : ''}>${e(t)}</button>`;
  H.open('Kis ne kya kiya', (noName() ? `<div class="box" style="margin:0 0 12px"><label for="mn">Aap ka naam kya dikhe?</label><input type="text" id="mn" maxlength="40" autocomplete="name"><button class="btn" data-c="ms">Naam rakho</button></div>` : '')
    + (N.length > 1 ? `<div class="chips wrap" role="group" aria-label="Kis ka kaam">${ch('who', '', 'Sab log')}${N.map(n => ch('who', n, n, 1)).join('')}</div>` : '')
    + `<div class="chips wrap" role="group" aria-label="Kaunsa kaam" style="margin-top:8px">${KIND.map(([v, t]) => ch('k', v, t)).join('')}</div>`
    + (R.map(x => { const t = ms(x.at), h = dayOf(t), n = x.by || 'Bina naam', o = (h !== d ? `<div class="lb">${e(h)}</div>` : '') + `<div class="lg">${face(n)}<p><strong data-raw>${e(n)}</strong><small>${clock(t)}</small><span>${lgt(x)}</span></p></div>`; d = h; return o; }).join('')
      || `<p class="empty">${L.length ? 'Is mein abhi kuch nahi.' : 'Abhi kuch nahi. Ab se jo bhi menu, saman, elaan ya dish badlega, uska naam aur waqt yahan aayega.'}</p>`));
  if (!first) { $('dlg').scrollTop = top; if (typed) $('mn').value = typed; }
}
function setName(v) {
  mine = { ...mine, name: v }; UR.raw(v);
  return saveMine({ name: v }).catch(fail);
}

const wait = () => list.filter(d => !d.ok && !d.blocked && d.name);
const seen = () => +store.get('ammi-seen') || 0;
function badge() { const n = wait().length + (notes || []).filter(x => x.from !== myId && ms(x.at) > seen()).length + groups((posts || []).filter(p => !p.ok && p.from !== myId && ms(p.at) > seen())).length, b = $('bn'); if (b) { b.hidden = !n; b.textContent = n; } }

function onUser(u) {
  unDev?.(); unList?.(); unDev = unList = null; mine = {}; admin = false;
  if (!u) return gate();
  if (!u.isAnonymous) {
    /* admin wahi hai jise database ke rules admin maanein */
    let k = store.get('ammi-dev'); if (!k) { k = 'admin-' + Math.random().toString(36).slice(2, 10); store.set('ammi-dev', k); }
    myId = k;
    unList = fs.collection('devices').onSnapshot(s => {
      admin = true;
      const an = store.get('ammi-anon');
      if (an) { const d = s.docs.find(d => d.id === an); store.set('ammi-anon', null); if (d && !d.data().ok) fs.doc('devices/' + an).delete().catch(() => {}); }
      list = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => !d.admin && d.id !== an); mine = s.docs.find(d => d.id === myId)?.data() || {}; list.forEach(d => UR.raw(d.name)); UR.raw(mine.name);
      if (resolve || document.body.classList.contains('gate')) enter();
      badge(); if (sheet === 'bell') bell(); else knock();
    }, e => { if (e?.code === 'permission-denied') { auth.signOut(); H.toast('Ye account admin nahi hai'); } else fail(e); });
    return;
  }
  myId = u.uid;
  let was = false;
  unDev = fs.doc('devices/' + myId).onSnapshot({ includeMetadataChanges: true }, s => {
    if (!s.exists) { if (s.metadata.fromCache && navigator.onLine) return; if (was) return location.reload(); if (!s.metadata.fromCache) gate(); return; }
    mine = s.data(); UR.raw(mine.name);
    if (mine.ok) { was = true; enter(); if (sheet === 'bell') bell(); }
    else if (was) location.reload(); else if (screen !== 'adm') gateWait();
  }, fail);
}

/* notification khud chalu: phone ek baar ijazat poochta hai, uske liye pehla touch chahiye */
const pushOk = () => cfg.vapidKey && 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
const saveMine = d => fs.doc('devices/' + myId).set(admin ? { name: mine.name || 'Admin', ok: true, admin: true, ...d } : d, { merge: true });
async function token() {
  const reg = await navigator.serviceWorker.ready, t = await firebase.messaging().getToken({ vapidKey: cfg.vapidKey, serviceWorkerRegistration: reg });
  if (t && t !== mine.tok) { mine = { ...mine, tok: t }; await saveMine({ tok: t }); }
  if (sheet === 'bell') bell();
}
let armed = false;
const askPush = () => Notification.requestPermission().then(p => { if (p === 'granted' && (admin || mine.ok)) return token(); }).catch(() => {});
function autoPush() {
  if (!pushOk()) return;
  if (Notification.permission === 'granted') return token().catch(() => {});
  if (Notification.permission === 'default' && !armed) { armed = true; document.addEventListener('click', askPush, { once: true, capture: true }); }
}

/* admin ke samne naye phone ki darkhwast khud khul jati hai */
function knock() {
  const n = wait().filter(d => !asked.has(d.id));
  if (sheet === 'knock' ? wait().length : n.length && !$('dlg').open) {
    wait().forEach(d => asked.add(d.id)); sheet = 'knock';
    H.open('Naya phone access maang raha hai', wait().map(row).join(''));
  } else if (sheet === 'knock') H.close();
}
const row = d => `<div class="box" style="margin:0 0 10px"><h3>${H.esc(d.name || 'Naam nahi likha')}</h3><p style="color:var(--soft);font-size:15px">${H.esc(d.ua || '')}${d.at ? ', ' + ago(ms(d.at)) + ' juda' : ''}${d.blocked ? ', band kiya hua' : d.ok ? (d.w === false ? ', sirf dekh sakta hai' : '') : ''}</p>
  <div class="row" style="margin:10px 0 0">${d.ok ? `<button class="btn two" data-c="dw" data-v="${d.w === false ? 1 : ''}" data-id="${H.esc(d.id)}">${d.w === false ? 'Badalne bhi do' : 'Sirf dekhne do'}</button><button class="btn two" data-c="db" data-id="${H.esc(d.id)}">Band karo</button><button class="btn two" data-c="nb" data-id="${H.esc(d.id)}" style="flex-basis:100%">Naam badlo</button>`
    : `<button class="btn" data-c="do" data-id="${H.esc(d.id)}">Accept karo</button>${d.blocked ? '' : `<button class="btn two" data-c="db" data-id="${H.esc(d.id)}">Mana karo</button>`}`}</div></div>`;
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'abhi' : m < 60 ? m + ' minute pehle' : m < 1440 ? Math.round(m / 60) + ' ghante pehle' : Math.round(m / 1440) + ' din pehle'; };

function bell() {
  const e = H.esc, first = sheet !== 'bell', old = seen(); sheet = 'bell';
  const top = $('dlg').scrollTop, det = !first && !!$('dlgB').querySelector('details')?.open, n = mine.noti || {}, up = H.upcoming(), W = wait(), rest = list.filter(d => d.ok || d.blocked);
  const chip = (v, t) => `<button data-c="nt" data-v="${v}" aria-pressed="${n[v] !== false}">${t}</button>`;
  const item = (t, b, s, hot, own) => `<div class="box" style="margin:0 0 10px;padding:12px 16px${hot ? ';box-shadow:inset 0 0 0 2px var(--zaf)' : ''}"><h3>${e(t)}</h3>${b ? `<p${own ? ' data-raw' : ''} style="white-space:pre-line;font-size:15px;margin-top:4px">${e(b)}</p>` : ''}<p style="color:var(--soft);font-size:14px;margin-top:4px">${e(s)}</p></div>`;
  const upD = new Set(up.map(x => x.k)), N = (notes || []).filter(x => !upD.has(x.day) && x.day >= H.today());
  const state = !pushOk() ? (isIos && !standalone() ? 'iPhone par app ko Home Screen par lagaoge to notification aayegi.' : 'Is phone ya browser mein notification nahi chalti.')
    : Notification.permission === 'denied' ? 'Phone ne notification rok rakhi hai. Phone ki settings mein is app ki notification chalu karo.' : '';
  const PG = groups((posts || []).filter(p => !p.ok && Date.now() - ms(p.at) < 1728e5)).slice(0, 8);
  H.open('Notification', `<button class="btn two" data-c="lg" style="width:100%;margin-bottom:12px">Kis ne kya kiya</button>` + (W.length ? `<div class="lb" style="margin-top:4px">Access maang rahe hain</div>${W.map(row).join('')}` : '')
    + (PG.length ? `<div class="lb">Ghar ki khabar</div>${PG.map(g => item(g.title, g.body, (g.by ? g.by + ', ' : '') + ago(g.at), g.from !== myId && g.at > old, g.k === 'e')).join('')}` : '')
    + (up.length ? `<div class="lb">Khaas din</div>${up.map(x => { const m = (notes || []).find(q => q.day === x.k); return item(x.when + ': ' + x.title, x.body, m?.by ? m.by + ' ne lagaya, ' + ago(ms(m.at)) : '', m && m.from !== myId && ms(m.at) > old); }).join('')}` : '')
    + N.map(x => item(x.title, x.body, (x.by ? x.by + ', ' : '') + ago(ms(x.at)), x.from !== myId && ms(x.at) > old)).join('')
    + (!W.length && !up.length && !N.length && !PG.length ? '<p class="empty">Abhi koi notification nahi. Dawat, elaan ya lane ki cheez likhoge to yahan aur sab ke phone par aayegi.</p>' : '')
    + `<div class="lb">Phone par kya kya aaye</div>${state ? `<p style="color:var(--soft)">${state}</p>` : `<div class="chips wrap">${chip('m', 'Subah aaj ka menu')}${chip('t', 'Raat ko kal ki tayyari')}${chip('d', 'Dawat aur khaas din')}${chip('b', 'Lana hai aur elaan')}</div>`}`
    + `<p style="color:var(--soft);font-size:15px;margin-top:10px">Subah aur raat wali notification app khud bhejta hai. Baqi sab mein bhejne wale ka naam hota hai.</p><div class="lb">Aap ka naam</div><div class="nmr"><strong data-raw>${e(noName() ? '–' : mine.name)}</strong><button data-c="nb" style="color:var(--link)">Naam badlo</button></div>`
    + (admin ? `${rest.length ? `<details${det ? ' open' : ''} style="margin-top:18px"><summary style="font-weight:700;min-height:44px;cursor:pointer">Ghar walon ke phone (${rest.length})</summary>${rest.map(row).join('')}</details>` : ''}
      <div class="row"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(U('Ammi aaj kaa pakaye ke: ghar ka menu. Link kholo, main access de dunga.\n') + location.href.split('#')[0])}">Ghar walon ko link bhejo</a></div><button data-c="out" style="width:100%;color:var(--soft)">Admin logout</button>` : ''));
  if (!first) $('dlg').scrollTop = top;
  store.set('ammi-seen', Date.now()); badge();
}

const dev = (id, d) => fs.doc('devices/' + id).set(d, { merge: true }).catch(fail);
const C = {
  here() { sessionStorage.setItem('ammi-here', 1); gate(); },
  go() { const v = $('gn').value.trim().slice(0, 40); if (!v) { $('gn').focus(); return H.toast('Pehle apna naam likho'); } if (pushOk() && Notification.permission === 'default') askPush(); request(v); },
  nm() { const v = $('gn').value.trim().slice(0, 40); if (!v) return H.toast('Naam likho'); if (pushOk() && Notification.permission === 'default') askPush(); saveMine({ name: v }).then(wake).catch(fail); },
  adm: gateAdmin, back() { screen = ''; auth.currentUser ? gateWait() : gate(); }, bell,
  nt(b) { const n = { ...mine.noti, [b.dataset.v]: mine.noti?.[b.dataset.v] === false }; mine = { ...mine, noti: n }; saveMine({ noti: n }).catch(fail); bell(); },
  do(b) { dev(b.dataset.id, { ok: true, blocked: false }); H.toast('Access de diya'); }, db: b => dev(b.dataset.id, { ok: false, blocked: true }), dw: b => dev(b.dataset.id, { w: !!b.dataset.v }),
  pl: lana, pe: elaan,
  pt(b) { const v = b.dataset.v; pick = pick.includes(v) ? pick.filter(x => x !== v) : [...pick, v]; b.setAttribute('aria-pressed', pick.includes(v)); },
  pf(b) { $('pe').value = U(b.dataset.v); },
  ps() {
    const have = new Set(open_().map(p => p.t.toLowerCase())), all = [...pick, ...$('pi').value.split(/[,\n،]+/)].map(x => UR.ro(x.trim().replace(/\s+/g, ' ').slice(0, 60))).filter(Boolean).map(x => x[0].toUpperCase() + x.slice(1));
    if (!all.length) return H.toast('Pehle likho ya chuno ke kya lana hai');
    const T = [...new Map(all.map(x => [x.toLowerCase(), x])).values()].filter(x => !have.has(x.toLowerCase())).slice(0, 20);
    if (!T.length) return H.toast('Ye pehle se list mein hai');
    post('l', T, 'List mein aa gaya, sab ko khabar jayegi');
  },
  pg() { const t = UR.ro($('pe').value.trim().slice(0, 200)); if (!t) return H.toast('Pehle elaan likho'); post('e', [t], 'Elaan ho gaya, sab ko khabar jayegi'); },
  pd(b) { const id = b.dataset.id, p = posts.find(x => x.id === id); if (!p) return; tick(id, true); H.toast(p.t + ' aa gaya', () => tick(id, false)); },
  pr: b => tick(b.dataset.id, false),
  py(b) { const p = posts.find(x => x.id === b.dataset.id); if (p) log('l', 'List se hataya: ' + p.t); fs.doc('board/' + b.dataset.id).delete().catch(fail); H.toast('List se hata diya'); },
  px(b) { const p = posts.find(x => x.id === b.dataset.id); if (p) log('e', 'Elaan hataya: ' + p.t); fs.doc('board/' + b.dataset.id).delete().catch(fail); H.toast('Elaan hata diya'); },
  lg: hist, lf(b) { lf[b.dataset.f] = b.dataset.v; hist(); },
  ms() { const v = $('mn').value.trim().slice(0, 40); if (!v) { $('mn').focus(); return H.toast('Pehle naam likho'); } setName(v); $('mn').value = ''; if (sheet === 'log') hist(); else bell(); H.toast('Naam rakh diya'); },
  /* naam badlo: apna, ya admin kisi phone ka */
  nb(b) { nud = !!b.dataset.nudge; const id = b.dataset.id || '', d = id ? list.find(x => x.id === id) : mine; sheet = 'naam'; H.open(id ? 'Is phone ka naam' : 'Aap ka naam', `${b.dataset.nudge ? '<p style="margin-bottom:12px">Ek baar apna naam likh do, taake sab ko maloom ho kis ne kya kiya.</p>' : ''}<label for="nn">Naam</label><input type="text" id="nn" maxlength="40" autocomplete="off" value="${H.esc(d?.name || '')}"><button class="btn" data-c="ns" data-id="${H.esc(id)}" style="width:100%;margin-top:14px">Save karo</button>`); $('nn').focus(); },
  ns(b) { const v = $('nn').value.trim().slice(0, 40), id = b.dataset.id; if (!v) return H.toast('Pehle naam likho'); if (id) { UR.raw(v); list = list.map(x => x.id === id ? { ...x, name: v } : x); dev(id, { name: v }); } else setName(v); if (nud) { nud = false; H.close(); } else bell(); H.toast('Naam rakh diya'); },
  async out() { await auth.signOut(); location.reload(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) C[b.dataset.c](b); });
document.addEventListener('submit', async e => { if (e.target.id !== 'af') return; e.preventDefault(); if (pushOk() && Notification.permission === 'default') askPush(); try { await auth.signInWithEmailAndPassword($('ae').value.trim(), $('ap').value); } catch (x) { fail(x); } });
document.addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.id === 'gn') document.querySelector('[data-c=go]') ? C.go() : C.nm(); if (e.target.id === 'pi') C.ps(); if (e.target.id === 'mn') C.ms(); if (e.target.id === 'nn') C.ns(document.querySelector('[data-c=ns]')); });
$('dlg').addEventListener('close', () => sheet = '');

const st = document.createElement('style');
st.textContent = '.wh{display:block;font-weight:500}.cur .wh{font-size:15px;color:var(--soft)}.lg{display:grid;grid-template-columns:40px 1fr;gap:12px;padding:11px 0;border-bottom:1px solid var(--line)}.fc{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:18px;line-height:1}.lg p{margin:0;overflow-wrap:anywhere}.lg strong,.lg small{display:inline-block}.lg small{color:var(--soft);font-size:14px;margin-inline-start:8px}.lg p>span{display:block;white-space:pre-line}.nmr{display:flex;justify-content:space-between;align-items:center;min-height:48px}.nmr button{min-height:48px}.tz{display:grid;grid-template-columns:32px 1fr;gap:10px;align-items:center;width:100%;min-height:48px;margin-top:10px;padding-top:10px;border-top:1px solid var(--line);text-align:start;font-size:15px;font-weight:500}.tz .fc{width:32px;height:32px;font-size:15px}.tz small{display:block;color:var(--link);font-size:14px;font-weight:700}.lx{display:grid;grid-template-columns:1fr 44px;border-bottom:1px solid var(--line)}.lx .lr{border:0}.lx>button:last-child{font-size:22px;color:var(--soft)}.lr{display:grid;grid-template-columns:28px 1fr;gap:12px;align-items:center;width:100%;min-height:48px;padding:6px 0;text-align:left;border-bottom:1px solid var(--line)}.lr i{width:28px;height:28px;border-radius:50%;box-shadow:inset 0 0 0 2px var(--soft);display:grid;place-items:center}.lr i .ic{width:18px;opacity:0}.lr small,.el small{display:block;font-size:14px;font-weight:500;color:var(--soft)}.lr.ok span{color:var(--soft);text-decoration:line-through}.lr.ok i{background:var(--anaar);box-shadow:none;color:#fff}.lr.ok .ic{opacity:1!important}.el{display:flex;gap:10px;align-items:start;padding:12px 14px;border-radius:16px;background:light-dark(#fae3e9,#4a1626);margin-bottom:10px;font-weight:700;overflow-wrap:anywhere}.el p{flex:1;white-space:pre-line}.el button{width:44px;margin:-8px -8px -8px 0;font-size:22px}section.bd .row{margin:0}section.bd .btn{width:auto;margin:0;padding-inline:10px}section.bd .lr+.row{margin-top:12px}.gate nav,.gate #bhejo,.gate #strip,.gate #bell,.gate #inst{display:none!important}#bell{position:relative}#bn{position:absolute;top:-5px;right:-5px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:var(--zaf);color:#2a0b14;font-size:13px;line-height:22px;text-align:center}';
document.head.append(st);

window.CLOUD = {
  log, ago, me: () => myName(),
  board() {
    if (!posts) return '';
    const L = open_(), E = elaans(), W = canPost(), e = H.esc; if (!W && !L.length && !E.length) return '';
    return `<section class="box bd" style="margin-bottom:12px">${E.map(p => `<div class="el"><p><span data-raw>${e(p.t)}</span><small>${e((p.by ? p.by + ', ' : '') + ago(ms(p.at)))}</small></p>${admin || p.from === myId ? `<button data-c="px" data-id="${e(p.id)}" aria-label="Elaan hatao">×</button>` : ''}</div>`).join('')}
      ${L.length ? `<h3>Ye lana hai</h3>${L.slice(0, 3).map(lrow).join('')}${L.length > 3 ? `<button data-c="pl" style="width:100%;color:var(--link)">Sab dekho (${L.length})</button>` : ''}` : ''}
      ${W ? `<div class="row"><button class="btn two" data-c="pl">Kuch lana hai</button><button class="btn two" data-c="pe">Elaan karo</button></div>` : ''}${logs?.length ? `<button class="tz" data-c="lg">${face(logs[0].by)}<span><strong data-raw>${e(logs[0].by || 'Bina naam')}</strong>, ${ago(ms(logs[0].at))}: ${lgt(logs[0])}<small>Kis ne kya kiya, sab dekho</small></span></button>` : ''}</section>`;
  },
  start(h) {
    H = h; firebase.initializeApp(cfg.firebase); auth = firebase.auth(); fs = firebase.firestore();
    fs.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    return new Promise(r => { resolve = r; auth.onAuthStateChanged(onUser); });
  },
  /* dawat ya khaas din save hua: sab ko khabar */
  event(day, o, title, body) {
    if (canWrite()) fs.doc('notices/' + day + '-' + (o === 'txt' ? 'txt' : 'occ')).set({ day, o, title: title.slice(0, 80), body: (body.slice(0, 240) + (myName() ? '\n' + myName() + ' ne lagaya' : '')).trim(), by: myName(), from: myId, at: TS() }).then(wake).catch(() => {});
  }
};
})();
